#include <stdio.h>
#include <string.h>
#include <math.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "freertos/semphr.h"
#include "driver/i2c_master.h"
#include "driver/gpio.h"
#include "driver/spi_master.h"
#include "driver/usb_serial_jtag.h"
#include "esp_lcd_panel_ops.h"
#include "esp_lcd_io_spi.h"
#include "esp_lcd_co5300.h"
#include "esp_timer.h"
#include "esp_heap_caps.h"
#include "lvgl.h"
#include "esp32s3/rom/tjpgd.h"
#include "voice_capture.h"
#include "voice_ble.h"
#include "mission_cards.h"
#define FIRST_FLIGHT (4+(int)(sizeof studies/sizeof studies[0]))
#define MISSIONS (FIRST_FLIGHT+(int)(sizeof flights/sizeof flights[0]))

// The Astrolabe CO5300 driver records panel bring-up diagnostics here.
volatile uint32_t g_faculty175_boot_stage;
volatile int32_t g_faculty175_boot_last_err;
#define W 466
#define GOLD 0xffcf80
#define MINT 0x82efdc
#define WHITE 0xeaf4ff
#define INK 0x081326
#define MID 0x163450
#define DELAY(ms) vTaskDelay(pdMS_TO_TICKS(ms))

static uint32_t now(void){return esp_timer_get_time()/1000;}
static esp_lcd_panel_handle_t panel;
static i2c_master_bus_handle_t bus;
static i2c_master_dev_handle_t touch;
static SemaphoreHandle_t completed;
static int frames,contacts;
static bool touch_ok;
static volatile bool irq;
static void touch_irq(void *arg){irq=true;}
static uint16_t *capture;
static bool done(esp_lcd_panel_io_handle_t io,esp_lcd_panel_io_event_data_t *ev,void *arg){
    BaseType_t wake=pdFALSE;
    xSemaphoreGiveFromISR(completed,&wake);
    return wake==pdTRUE;
}
static void flush(lv_display_t *display,const lv_area_t *area,uint8_t *data){
    if(capture){
        int w=lv_area_get_width(area);
        for(int y=area->y1;y<=area->y2;y++)
            memcpy(capture+y*W+area->x1,data+(y-area->y1)*w*2,w*2);
    }
    lv_draw_sw_rgb565_swap(data,lv_area_get_size(area));
    ESP_ERROR_CHECK(esp_lcd_panel_draw_bitmap(panel,area->x1,area->y1,area->x2+1,area->y2+1,data));
    if(!xSemaphoreTake(completed,pdMS_TO_TICKS(500)))abort();
    if(lv_display_flush_is_last(display))frames++;
    lv_display_flush_ready(display);
}
static void align_area(lv_event_t *e){
    lv_area_t *a=lv_event_get_param(e);
    a->x1 &= ~1;a->y1 &= ~1;a->x2 |= 1;a->y2 |= 1;
}
static void hardware(void){
    usb_serial_jtag_driver_config_t usb=USB_SERIAL_JTAG_DRIVER_CONFIG_DEFAULT();
    usb.tx_buffer_size=4096;usb.rx_buffer_size=24576;
    ESP_ERROR_CHECK(usb_serial_jtag_driver_install(&usb));
    DELAY(200);

    i2c_master_bus_config_t cfg={.i2c_port=0,.sda_io_num=15,.scl_io_num=14,
        .clk_source=I2C_CLK_SRC_DEFAULT,.glitch_ignore_cnt=7,.flags.enable_internal_pullup=1};
    ESP_ERROR_CHECK(i2c_new_master_bus(&cfg,&bus));
    completed=xSemaphoreCreateBinary();
    spi_bus_config_t spi=CO5300_PANEL_BUS_QSPI_CONFIG(38,4,5,6,7,W*16*2);
    ESP_ERROR_CHECK(spi_bus_initialize(SPI2_HOST,&spi,SPI_DMA_CH_AUTO));
    esp_lcd_panel_io_spi_config_t io=CO5300_PANEL_IO_QSPI_CONFIG(12,done,NULL);
    io.pclk_hz=40000000;io.trans_queue_depth=4;
    esp_lcd_panel_io_handle_t link;
    ESP_ERROR_CHECK(esp_lcd_new_panel_io_spi((esp_lcd_spi_bus_handle_t)SPI2_HOST,&io,&link));
    co5300_vendor_config_t vendor={.flags.use_qspi_interface=1};
    esp_lcd_panel_dev_config_t lcd={.reset_gpio_num=2,.rgb_ele_order=LCD_RGB_ELEMENT_ORDER_RGB,
        .bits_per_pixel=16,.vendor_config=&vendor};
    ESP_ERROR_CHECK(esp_lcd_new_panel_co5300(link,&lcd,&panel));
    ESP_ERROR_CHECK(esp_lcd_panel_reset(panel));
    ESP_ERROR_CHECK(esp_lcd_panel_set_gap(panel,6,0));
    ESP_ERROR_CHECK(esp_lcd_panel_init(panel));
    ESP_ERROR_CHECK(esp_lcd_panel_disp_on_off(panel,true));
    DELAY(1000);
    gpio_set_direction(11,GPIO_MODE_INPUT);
    gpio_set_pull_mode(11,GPIO_PULLUP_ONLY);
    i2c_device_config_t tp={.dev_addr_length=I2C_ADDR_BIT_LEN_7,.device_address=0x5a,.scl_speed_hz=100000};
    for(int i=0;i<4&&!touch_ok;i++){
        touch_ok=i2c_master_probe(bus,0x5a,40)==ESP_OK;
        if(!touch_ok)DELAY(120);
    }
    gpio_set_intr_type(11,GPIO_INTR_NEGEDGE);
    if(gpio_install_isr_service(0)==ESP_OK)gpio_isr_handler_add(11,touch_irq,NULL);
    ESP_ERROR_CHECK(i2c_master_bus_add_device(bus,&tp,&touch));
    capture=heap_caps_calloc(W*W,2,MALLOC_CAP_SPIRAM);
    lv_init();lv_tick_set_cb(now);
    lv_display_t *d=lv_display_create(W,W);
    lv_display_set_color_format(d,LV_COLOR_FORMAT_RGB565);
    lv_display_set_flush_cb(d,flush);
    lv_display_add_event_cb(d,align_area,LV_EVENT_INVALIDATE_AREA,NULL);
    void *buf=heap_caps_malloc(W*16*2,MALLOC_CAP_DMA|MALLOC_CAP_INTERNAL);
    assert(buf);
    lv_display_set_buffers(d,buf,NULL,W*16*2,LV_DISPLAY_RENDER_MODE_PARTIAL);
}
static int pinch;
static bool read_touch(int *x,int *y){
    static bool tracking;
    if(!tracking&&!irq&&gpio_get_level(11))return false;
    irq=false;
    uint8_t cmd[]={0xd0,0,0xab},d[15];
    tracking=false;
    if(i2c_master_transmit_receive(touch,cmd,2,d,sizeof(d),30)!=ESP_OK)return false;
    i2c_master_transmit(touch,cmd,3,30);
    int count=d[5]&127;
    if(d[6]!=0xab||count<1||count>2||(d[0]&15)!=6)return false;
    pinch=0;
    *x=465-((d[1]<<4)|(d[3]>>4));*y=465-((d[2]<<4)|(d[3]&15));
    if(count==2&&(d[7]&15)==6){
        int u=465-((d[8]<<4)|(d[10]>>4)),v=465-((d[9]<<4)|(d[10]&15));
        if(u>=0&&u<W&&v>=0&&v<W)pinch=(int)hypotf(*x-u,*y-v);
    }
    tracking=*x>=0&&*x<W&&*y>=0&&*y<W;
    return tracking;
}

extern const uint8_t views[] asm("_binary_views_bin_start");
extern const uint8_t maps[] asm("_binary_maps_bin_start");
static const char *sites[]={"Pisa","Borobudur","Machu Picchu","Tikal"};
static const char *choices[][2]={{"Leaning tower","Round roof"},{"Little bells","Big steps"},
    {"Green terraces","Stone walls"},{"Tall temple","Two temples"}};
static const char *science[]={"Gravity pulls straight down. Can you see the tower lean?",
 "Look for small bell shapes around the big stupa.",
 "Terraces make flat steps on a steep mountain.",
 "Which temple casts the longer shadow?"};
static const char *position[]={"43.724 N   10.395 E","7.608 S   110.204 E","13.164 S   72.545 W","17.222 N   89.624 W"};
static const char *titles[]={"EXPLORE","FLY","DRIVE","MAP","NAVIGATION","SCIENCE"};
enum {EXPLORE,FLY,DRIVE,MAP,NAV,SCIENCE};
enum {CONDUCTOR,NAVIGATOR,SCIENTIST,CARTOGRAPHER,EXPLORER,HELM,COMMS,ROLES};
static const char *roles[]={"Conductor","Navigator","Scientist","Cartographer","Explorer","Helm","Communication"};
static const char *duties[]={"Choose the next stop","Plot the route","Find clues","Read the map","Pick a favorite","Fly and drive","Send a message"};
static int role=-1,selected,taken,counts[4];
static lv_obj_t *tally;
static bool crew,picking;
static int route=-1,next_route=-1;
static int stage,signal_id,range_m,mission,study=-1,next_study=-1;
static const char *signals[]={"Ready!","Slow down","Look here!","I need help"};
static lv_obj_t *dots[10],*bearing,*feed;
static uint32_t live_at,sent_at;
static bool pilot(void){return !crew||role==HELM;}
void ota_init(void);
void ota_pair(char *);
void ota_status(void);
enum {RADIO=6,GLOBE=7};
static char focus[48]="Open shared screen";
static int home(void){
    if(study>=0)return EXPLORE;
    if(role==COMMS)return RADIO;
    if(!stage)return role==CONDUCTOR?GLOBE:EXPLORE;
    if(role==NAVIGATOR)return MAP;
    if(role==HELM)return FLY;
    if(role==SCIENTIST)return SCIENCE;
    if(role==CARTOGRAPHER)return MAP;
    return !crew&&stage==1?FLY:EXPLORE;
}
static int page,site,choice,scene,angle=30,alt,speed,ack=-1;
static uint32_t received;
static bool linked,busy;
static lv_obj_t *root,*status,*left,*right,*cursor,*dial,*caption;
static lv_image_dsc_t texture;

static lv_obj_t *label(const char *s,int x,int y,const lv_font_t *font,int color){
    lv_obj_t *p=lv_label_create(root);
    lv_obj_set_style_text_font(p,font,0);
    lv_obj_set_style_text_color(p,lv_color_hex(color),0);
    lv_label_set_text(p,s);
    lv_obj_align(p,LV_ALIGN_CENTER,x,y);
    return p;
}
static lv_obj_t *disc(int size,int color){
    lv_obj_t *d=lv_obj_create(root);
    lv_obj_remove_style_all(d);
    lv_obj_set_size(d,size,size);
    lv_obj_set_style_radius(d,LV_RADIUS_CIRCLE,0);
    lv_obj_set_style_bg_color(d,lv_color_hex(color),0);
    lv_obj_set_style_bg_opa(d,LV_OPA_COVER,0);
    lv_obj_center(d);return d;
}
static void picture(const uint8_t *data,int w,int h,int y){
    texture=(lv_image_dsc_t){.header={.magic=LV_IMAGE_HEADER_MAGIC,.cf=LV_COLOR_FORMAT_RGB565,
       .w=w,.h=h,.stride=w*2},.data_size=w*h*2,.data=data};
    lv_obj_t *img=lv_image_create(root);
    lv_image_set_src(img,&texture);lv_obj_align(img,LV_ALIGN_CENTER,0,y);
}
static void metric(lv_obj_t *obj,int n,const char *unit){
    char text[32];
    if(!linked||alt<0)snprintf(text,sizeof text,"-- %s",unit);
    else snprintf(text,sizeof text,"%d %s",n,unit);
    if(strcmp(lv_label_get_text(obj),text))lv_label_set_text(obj,text);
}
static enum {OFF,USB_VOICE,BLE_WAIT,BLE_VOICE} mode;
static voice_state singer;
static uint32_t armed_at,last_audio,error_until;
static bool send_failed;
static void send_voice(uint8_t status,uint8_t a,uint8_t b){
    if(mode==BLE_VOICE){
        if(!voice_ble_send(status,a,b))send_failed=true;
    }else if(mode==USB_VOICE){
        char line[32];
        int len=snprintf(line,sizeof line,"ASTROMIDI %u %u %u\n",status,a,b);
        if(usb_serial_jtag_write_bytes(line,len,pdMS_TO_TICKS(4))!=len)send_failed=true;
    }
}
static void stop_voice(bool error){
    voice_end(&singer,send_voice);
    voice_capture_stop();
    if(mode==BLE_VOICE||mode==BLE_WAIT)voice_ble_close();
    mode=OFF;
    send_failed=false;
    error_until=error?now()+4000:0;
}
static void arm_voice(bool radio){
    if(mode==BLE_WAIT&&radio&&voice_ble_ready()){
        mode=BLE_VOICE;
        armed_at=last_audio=now();
        if(!voice_capture_start(bus))stop_voice(true);
        return;
    }
    if(mode!=OFF){stop_voice(false);return;}
    armed_at=last_audio=now();
    if(radio){
        mode=BLE_WAIT;
        if(!voice_ble_open())stop_voice(true);
    }else{
        mode=USB_VOICE;
        if(!linked||!voice_capture_start(bus))stop_voice(true);
    }
}
static void poll_voice(void){
    if(mode==OFF)return;
    uint32_t t=now();
    if(mode==BLE_WAIT){
        if(t-armed_at>60000){stop_voice(false);return;}
        return;
    }
    if(t-armed_at>600000||(mode==USB_VOICE?!linked:!voice_ble_ready())){
        stop_voice(false);return;
    }
    int16_t *samples;
    int result=voice_capture_read(&samples);
    if(result==1){
        last_audio=t;
        if(t-armed_at>180)voice_process(&singer,samples,send_voice);
    }
    if(send_failed||result<0||t-last_audio>600)stop_voice(true);
}
static enum {NORMAL,ASK,LISTEN,THINK,REVIEW,RETRY,WIFI_SETUP,BROWSE,LAUNCH} panel_mode;
static int turn,blocks;
static char transcript[97],action_text[60];
static uint32_t panel_at;
static int old_code=-2;
static bool held_talk;
static void draw(void);
static void close_panel(void){
    if(panel_mode==LISTEN)voice_capture_stop();
    if(panel_mode==WIFI_SETUP)voice_ble_close();
    held_talk=false;panel_mode=NORMAL;transcript[0]=0;
}
static void show_panel(int next){
    panel_mode=next;panel_at=now();draw();
}
static void start_setup(void){
    if(mode!=OFF||panel_mode!=NORMAL)return;
    old_code=-2;
    if(setup_ble_open())show_panel(WIFI_SETUP);
}
static void speech_done(bool ok){
    voice_capture_stop();
    if(ok&&blocks>=6){
        char line[64];
        int n=snprintf(line,sizeof line,"UTT %d %d %d %d\n",scene,role,turn,blocks);
        usb_serial_jtag_write_bytes(line,n,pdMS_TO_TICKS(20));
        show_panel(THINK);
    }else show_panel(RETRY);
}
static void speech_poll(void){
    setup_ble_poll();
    uint32_t elapsed=now()-panel_at;
    if(panel_mode==WIFI_SETUP){
        if(!setup_ble_active()||elapsed>120000){close_panel();draw();}
        else if(old_code!=setup_ble_code()){old_code=setup_ble_code();draw();}
    }else if(panel_mode==LISTEN){
        if(!linked||elapsed>=6000){speech_done(linked);return;}
        int16_t *samples;
        int result=voice_capture_read(&samples);
        if(result<0||now()-last_audio>700){speech_done(false);return;}
        if(result==1){
            last_audio=now();
            if(elapsed<120)return;
            int32_t diff[2]={0};
            for(int i=2;i<VOICE_FRAMES*2;i++){
                diff[i%2]+=abs(samples[i]-samples[i-2]);
            }
            int channel=diff[1]>diff[0];
            for(int i=0;i<VOICE_FRAMES;i++)samples[i]=samples[2*i+channel];
            char line[64];
            int n=snprintf(line,sizeof line,"PCM %d %d %d %d\n",scene,role,turn,blocks++);
            if(usb_serial_jtag_write_bytes(line,n,pdMS_TO_TICKS(15))!=n||
               usb_serial_jtag_write_bytes(samples,1280,pdMS_TO_TICKS(30))!=1280)speech_done(false);
        }
    }else if(panel_mode==THINK&&elapsed>30000)show_panel(RETRY);
    else if(panel_mode==REVIEW&&elapsed>30000){close_panel();draw();}
}
static void update(void){
    if(panel_mode!=NORMAL)return;
    if(picking||page==GLOBE)return;
    if(crew&&role==CONDUCTOR&&page==EXPLORE){
        char text[40];
        snprintf(text,sizeof text,"%d VOTE%s   /   TAP TO CHOOSE",counts[choice],counts[choice]==1?"":"S");
        if(strcmp(lv_label_get_text(tally),text))lv_label_set_text(tally,text);
    }
    const char *state=!touch_ok?"TOUCH ERROR":!linked?"OFFLINE":busy?"WAIT":page==EXPLORE&&ack==choice?"VOTED":role>=0?roles[role]:"ASTRARIUM";
    if(mode==BLE_WAIT)state=voice_ble_ready()?"HOLD R: MIC":"PAIR ATLAS MIDI";
    else if(mode==BLE_VOICE)state=singer.note?"BLE VOICE":"BLE MIC ON";
    else if(mode==USB_VOICE)state=singer.note?"USB VOICE":"USB MIC ON";
    else if(error_until&&(int32_t)(error_until-now())>0)state="MIC ERROR";
    if(strcmp(lv_label_get_text(status),state))lv_label_set_text(status,state);
    if(page==RADIO){
        lv_label_set_text(feed,sent_at&&now()-sent_at<1800?"SENT":"TAP TO SEND");
    }else if(page==FLY||page==DRIVE){
        char text[44];
        snprintf(text,sizeof text,"TO SITE  %03d°   /   %d m",(angle+180)%360,range_m);
        lv_label_set_text(bearing,stage?text:"SELECT A SITE");
        const char *hint=!pilot()?"HELM CONTROLS":!stage?"WAITING":live_at&&now()-live_at<2400?"LIVE  /  DRAG TO STEER":"STILL  /  DRAG TO STEER";
        if(strcmp(lv_label_get_text(feed),hint))lv_label_set_text(feed,hint);
        metric(left,speed,"m/s");metric(right,alt,"m");
        lv_arc_set_value(dial,speed);
    }else if(page==MAP){
        float a=angle*.017453293f;
        if(!linked||alt<0)lv_obj_add_flag(cursor,LV_OBJ_FLAG_HIDDEN);
        else lv_obj_remove_flag(cursor,LV_OBJ_FLAG_HIDDEN);
        int radius=125;
        char text[48];
        snprintf(text,sizeof text,"%03d°   /   %d m",(angle+180)%360,range_m);
        lv_label_set_text(bearing,stage&&linked?text:"WAITING FOR SITE");
        for(int i=0;i<10;i++){
            float d=radius*(i+1)/11.f;
            lv_obj_align(dots[i],LV_ALIGN_CENTER,d*sinf(a),-d*cosf(a));
            if(!stage||!linked)lv_obj_add_flag(dots[i],LV_OBJ_FLAG_HIDDEN);
            else lv_obj_remove_flag(dots[i],LV_OBJ_FLAG_HIDDEN);
        }
        lv_obj_align(cursor,LV_ALIGN_CENTER,radius*sinf(a),-radius*cosf(a));
    }else if(page==NAV){
        metric(left,(angle+180)%360,"deg");metric(right,alt,"m");
    }
}
// Keep full-screen photos on boards with 3 MiB application slots.
typedef struct { const uint8_t *p; uint32_t left; uint16_t *dst; } photo_t;
static UINT read_photo(JDEC *j,BYTE *buf,UINT n){
    photo_t *f=j->device;
    if(n>f->left)n=f->left;
    if(buf)memcpy(buf,f->p,n);
    f->p+=n; f->left-=n; return n;
}
static UINT paint_photo(JDEC *j,void *rgb,JRECT *r){
    photo_t *f=j->device;
    uint8_t *p=rgb;
    for(int y=r->top;y<=r->bottom;y++)for(int x=r->left;x<=r->right;x++,p+=3)
        f->dst[y*400+x]=((p[0]>>3)<<11)|((p[1]>>2)<<5)|(p[2]>>3);
    return 1;
}
static uint16_t *photo(int index){
    static int cached=-1;
    static uint16_t *dst;
    static uint32_t work[1024];
    if(!dst)dst=heap_caps_malloc(400*400*2,MALLOC_CAP_SPIRAM);
    assert(dst);
    if(index==cached)return dst;
    photo_t f={views,0,dst};
    for(int i=0;i<=index;i++){
        f.p+=f.left; memcpy(&f.left,f.p,4); f.p+=4;
    }
    JDEC j;
    if(jd_prepare(&j,read_photo,work,sizeof work,&f)!=JDR_OK ||
       j.width!=400||j.height!=400||jd_decomp(&j,paint_photo,0)!=JDR_OK)
        memset(dst,0,400*400*2);
    cached=index;
    return dst;
}
// Expand once on page change. LVGL can then redraw a moving gauge without
// resampling the image on every update.
static uint16_t *pixels;
static void backdrop(int index){
    if(!pixels)pixels=heap_caps_malloc(W*W*2,MALLOC_CAP_SPIRAM);
    assert(pixels);
    const int size=page==MAP?220:400;
    if(route>=0){
        for(int i=0;i<W*W;i++)pixels[i]=page==MAP&&(!(i%W%40)||!(i/W%40))?0x1166:0x0864;
        picture((const uint8_t*)pixels,W,W,0);return;
    }
    const uint16_t *src=page==MAP?(const uint16_t *)maps+index*size*size:photo(index);
    for(int y=0;y<W;y++){
        int dy=y-W/2;
        for(int x=0;x<W;x++){
            int dx=x-W/2,r2=dx*dx+dy*dy;
            uint16_t c=src[(y*size/W)*size+x*size/W];
            if(page==MAP){
                int u=110+dx*144/104,v=110+dy*144/104;
                c=u>=0&&u<220&&v>=0&&v<220?src[v*220+u]:0x0864;
            }
            if(r2>233*233)c=0;
            else if(page==MAP){
                if(c==0x0864){
                    if(abs(dx)%40==0||abs(dy)%40==0)c=0x1146;
                    if(abs(r2-125*125)<140||abs(r2-65*65)<80)c=0x226c;
                }
            }else{
                int shade=page==NAV?45:page==SCIENCE?38:0;
                int edge=(abs(dy)-64)*65/100;
                if(edge>shade)shade=edge;
                if(page==FLY||page==DRIVE){
                    int band=77-abs(dy-107)/2;
                    if(band>shade)shade=band;
                }
                if(page==EXPLORE&&abs(dx)>155&&abs(dy)<55){
                    int side=(abs(dx)-155)*3/4;
                    if(side>shade)shade=side;
                }
                if(shade>90)shade=90;
                int k=100-shade;
                c=(((c>>11)*k/100)<<11)|((((c>>5)&63)*k/100)<<5)|((c&31)*k/100);
            }
            pixels[y*W+x]=c;
        }
    }
    picture((const uint8_t*)pixels,W,W,0);
}
static void draw(void){
    lv_obj_clean(root);
    lv_obj_set_style_bg_color(root,lv_color_hex(INK),0);
    if(panel_mode==BROWSE||panel_mode==LAUNCH){
        char pos[48];
        snprintf(pos,sizeof pos,"MISSION   %d / %d",mission+1,MISSIONS);
        label(pos,0,-174,&lv_font_montserrat_18,MINT);
        label(mission<4||mission>=FIRST_FLIGHT?"UNESCO FLIGHT":studies[mission-4].code,0,-115,&lv_font_montserrat_24,GOLD);
        if(panel_mode==BROWSE){
            label("<",-193,0,&lv_font_montserrat_32,MINT);
            label(">",193,0,&lv_font_montserrat_32,MINT);
        }
        lv_obj_t *title=label(mission<4?sites[mission]:mission>=FIRST_FLIGHT?flights[mission-FIRST_FLIGHT].name:studies[mission-4].title,0,-12,mission>=FIRST_FLIGHT?&lv_font_montserrat_18:&lv_font_montserrat_24,WHITE);
        lv_obj_set_width(title,322);lv_obj_set_style_text_align(title,LV_TEXT_ALIGN_CENTER,0);
        label(panel_mode==LAUNCH?"TAP TO START":"TAP TO SELECT",0,96,&lv_font_montserrat_24,GOLD);
        if(panel_mode==BROWSE)label("Up +10  /  Edge +100",0,129,&lv_font_montserrat_18,MINT);
        label("Cancel",0,175,&lv_font_montserrat_18,WHITE);
        return;
    }
    if(panel_mode==WIFI_SETUP){
        label("ASTROLABE",0,-162,&lv_font_montserrat_18,MINT);
        label("Wi-Fi setup",0,-103,&lv_font_montserrat_32,GOLD);
        char info[112],text[48];
        extern void ota_info(char *,size_t);
        ota_info(info,sizeof info);
        snprintf(text,sizeof text,"Astrolabe %.6s",info+6);
        label(text,0,-49,&lv_font_montserrat_24,WHITE);
        if(old_code>=0)snprintf(text,sizeof text,"%06d",old_code);
        else strcpy(text,"Bluetooth");
        label(text,0,14,&lv_font_montserrat_32,MINT);
        label(old_code>=0?"Enter on projector":"Open Crew devices",0,79,&lv_font_montserrat_24,WHITE);
        label("Tap to close",0,159,&lv_font_montserrat_18,GOLD);
        return;
    }
    if(panel_mode!=NORMAL){
        const char *questions[]={"Where next?","Which way to the site?","What do you notice?",
            "What is on the map?","What can you see?","Fly or drive?","What should we tell the crew?"};
        label(roles[role],0,-178,&lv_font_montserrat_18,MINT);
        label(route>=0?"World flight":study>=0?studies[study].code:stage?sites[site]:"Choose a site",0,-133,&lv_font_montserrat_24,GOLD);
        const char *text=panel_mode==REVIEW?transcript:panel_mode==LISTEN?"Listening...":
            panel_mode==THINK?"Thinking...":panel_mode==RETRY?"Please try again":
            !stage&&role!=COMMS?"Where shall we fly?":questions[role];
        char q[92];
        if(panel_mode==ASK&&study>=0){
            text=stage==2?"What did you learn?":studies[study].question;
        }else if(panel_mode==ASK&&stage==1&&(role==CONDUCTOR||role==EXPLORER)){
            snprintf(q,sizeof q,"%s or %s?",choices[site][0],choices[site][1]);text=q;
        }
        lv_obj_t *words=label(text,0,-19,panel_mode==REVIEW?&lv_font_montserrat_18:&lv_font_montserrat_24,WHITE);
        lv_obj_set_width(words,336);lv_obj_set_style_text_align(words,LV_TEXT_ALIGN_CENTER,0);
        label(panel_mode==REVIEW?action_text:panel_mode==LISTEN?"MIC ON   /   RELEASE":panel_mode==THINK?"MIC OFF":"HOLD TO TALK",
              0,98,&lv_font_montserrat_18,panel_mode==LISTEN?0xff9888:MINT);
        label("Cancel",0,170,&lv_font_montserrat_24,GOLD);
        return;
    }
    if(picking){
        bool locked=taken&(1<<selected);
        label("ASTRARIUM",0,-182,&lv_font_montserrat_18,MINT);
        label("Choose your role",0,-135,&lv_font_montserrat_24,WHITE);
        lv_obj_t *badge=disc(94,MID);
        lv_obj_align(badge,LV_ALIGN_CENTER,0,-58);
        const char *icons[]={LV_SYMBOL_PLAY,LV_SYMBOL_GPS,LV_SYMBOL_EYE_OPEN,LV_SYMBOL_LIST,LV_SYMBOL_IMAGE,LV_SYMBOL_UP,LV_SYMBOL_ENVELOPE};
        label(icons[selected],0,-58,&lv_font_montserrat_32,GOLD);
        label("<",-186,0,&lv_font_montserrat_32,MINT);
        label(">",186,0,&lv_font_montserrat_32,MINT);
        label(roles[selected],0,23,selected==COMMS?&lv_font_montserrat_24:&lv_font_montserrat_32,WHITE);
        label(duties[selected],0,67,&lv_font_montserrat_24,MINT);
        label(!linked?"OFFLINE":locked?"TAKEN":selected==role?"TAP TO RETURN":"TAP TO JOIN",0,124,&lv_font_montserrat_24,GOLD);
        label(role>=0?"Leave role":"Swipe to browse",0,174,&lv_font_montserrat_18,WHITE);
        return;
    }
    if(page==GLOBE){
        if(!pixels)pixels=heap_caps_malloc(W*W*2,MALLOC_CAP_SPIRAM);
        memset(pixels,0,W*W*2);
        picture((const uint8_t*)pixels,W,W,0);
        label("MISSIONS",0,-165,&lv_font_montserrat_18,GOLD);
        label("-", -160,106,&lv_font_montserrat_32,WHITE);
        label("+", 160,106,&lv_font_montserrat_32,WHITE);
        bearing=label(focus,0,141,&lv_font_montserrat_18,MINT);
        label("TALK",0,185,&lv_font_montserrat_18,GOLD);
        return;
    }
    int i=stage?site:choice;
    int frame=page==EXPLORE&&stage==1?choice+1:0;
    if(study<0)backdrop(page==MAP?site:i*3+frame);
    status=label("",0,-195,&lv_font_montserrat_18,MINT);
    if(page!=EXPLORE)label(page==RADIO?"CREW RADIO":page==MAP?(route>=0?"ROUTE":sites[site]):titles[page],0,-162,&lv_font_montserrat_24,GOLD);
    if(page==EXPLORE){
        if(route>=0){
            lv_obj_t *title=label(flights[route].name,0,0,&lv_font_montserrat_18,WHITE);
            lv_obj_set_width(title,326);lv_obj_set_style_text_align(title,LV_TEXT_ALIGN_CENTER,0);
            label("Fly again",0,107,&lv_font_montserrat_32,MINT);
        }else if(study>=0){
            lv_obj_t *q=label(stage==2?studies[study].title:studies[study].question,0,-12,&lv_font_montserrat_18,WHITE);
            lv_obj_set_width(q,325);lv_obj_set_style_text_align(q,LV_TEXT_ALIGN_CENTER,0);
            label(stage==2?"Fly again":studies[study].options[choice],0,99,&lv_font_montserrat_32,MINT);
        }else label(stage==0?sites[i]:stage==1?choices[i][choice]:"Fly again",0,133,&lv_font_montserrat_32,WHITE);
        if(role==CONDUCTOR)label("MISSIONS",0,-152,&lv_font_montserrat_24,GOLD);
        if(stage!=2){
            label("<",-203,0,&lv_font_montserrat_32,GOLD);
            label(">",203,0,&lv_font_montserrat_32,GOLD);
        }
    }else if(page==FLY||page==DRIVE){
        dial=lv_arc_create(root);
        lv_obj_set_size(dial,456,456);lv_obj_center(dial);
        lv_arc_set_rotation(dial,135);lv_arc_set_bg_angles(dial,0,270);
        lv_arc_set_range(dial,0,500);lv_obj_remove_style(dial,NULL,LV_PART_KNOB);
        lv_obj_set_style_arc_color(dial,lv_color_hex(MINT),LV_PART_INDICATOR);
        lv_obj_set_style_arc_color(dial,lv_color_hex(MID),LV_PART_MAIN);
        lv_obj_set_style_arc_opa(dial,LV_OPA_50,LV_PART_MAIN);
        label("SIM SPEED",-81,83,&lv_font_montserrat_18,MINT);
        left=label("",-81,116,&lv_font_montserrat_32,WHITE);
        label("SIM ALT",81,83,&lv_font_montserrat_18,MINT);
        right=label("",81,116,&lv_font_montserrat_32,WHITE);
        bearing=label("",0,-128,&lv_font_montserrat_18,MINT);
        feed=label("",0,49,&lv_font_montserrat_18,GOLD);
        label("--  +  --",0,0,&lv_font_montserrat_32,MINT);
        live_at=0;
        cursor=disc(16,GOLD);lv_obj_add_flag(cursor,LV_OBJ_FLAG_HIDDEN);
    }else if(page==MAP){
        label("N",0,-139,&lv_font_montserrat_18,MINT);
        label("W",-155,0,&lv_font_montserrat_18,MINT);
        label("E",155,0,&lv_font_montserrat_18,MINT);
        bearing=label("",0,147,&lv_font_montserrat_24,WHITE);
        for(int i=0;i<10;i++)dots[i]=disc(6,GOLD);
        disc(18,MINT);disc(9,INK);
    }else if(page==RADIO){
        label("<",-190,0,&lv_font_montserrat_32,GOLD);
        label(">",190,0,&lv_font_montserrat_32,GOLD);
        disc(300,INK);
        label(LV_SYMBOL_ENVELOPE,0,-65,&lv_font_montserrat_32,MINT);
        label(signals[signal_id],0,0,&lv_font_montserrat_32,WHITE);
        feed=label("",0,67,&lv_font_montserrat_18,GOLD);
    }else if(page==NAV){
        label(route>=0?"World flight":sites[site],0,-94,&lv_font_montserrat_32,WHITE);
        label(route>=0?flights[route].coords:position[site],0,-48,&lv_font_montserrat_24,MINT);
        label("BEARING TO SITE",0,0,&lv_font_montserrat_18,GOLD);
        left=label("",0,40,&lv_font_montserrat_32,WHITE);
        right=label("",0,94,&lv_font_montserrat_24,MINT);
    }else{
        label(route>=0?"Look closely":sites[site],0,-103,&lv_font_montserrat_32,WHITE);
        caption=label(route>=0?"Which shapes tell you about the land below?":science[site],0,58,&lv_font_montserrat_24,WHITE);
        lv_obj_set_width(caption,320);
        lv_obj_set_style_text_align(caption,LV_TEXT_ALIGN_CENTER,0);
    }
    if(crew&&page==EXPLORE)tally=label(role==CONDUCTOR?"TAP TO CHOOSE":"TAP TO VOTE",0,-106,&lv_font_montserrat_18,GOLD);
    label(study>=0?"TALK":crew?"<     TALK     >":"<     PAGES     >",0,178,&lv_font_montserrat_24,GOLD);
    if(page==MAP)cursor=disc(15,GOLD);
    update();
}
static void send_msg(char op,int a,int b){
    char buf[120];
    int len=snprintf(buf,sizeof buf,"ASTRO1 %c %d %d %d %d %d %d %d\n",op,scene,a,b,frames,contacts,touch_ok,panel_mode==NORMAL?page:8);
    usb_serial_jtag_write_bytes(buf,len,pdMS_TO_TICKS(8));
}
static bool pressing,steering;
static uint8_t *jpeg;
static int pending,filled;
static uint32_t started;
static void display_live(void){
    if(panel_mode!=NORMAL||picking)return;
    if(page!=GLOBE&&(role!=HELM||!stage||(page!=FLY&&page!=DRIVE)))return;
    static uint32_t work[1024];
    static uint16_t *frame;
    if(!frame)frame=heap_caps_malloc(400*224*2,MALLOC_CAP_SPIRAM);
    if(!frame)return;
    photo_t f={jpeg,filled,frame};
    JDEC j;
    if(jd_prepare(&j,read_photo,work,sizeof work,&f)!=JDR_OK||
       j.width!=224||j.height!=224||jd_decomp(&j,paint_photo,0)!=JDR_OK)return;
    for(int y=0;y<W;y++){
        int k=page==GLOBE?(y<92||y>355?45:100):(y<122||y>262?45:85);
        for(int x=0;x<W;x++){
            uint16_t c=frame[(y*224/W)*400+x*224/W];
            pixels[y*W+x]=(((c>>11)*k/100)<<11)|((((c>>5)&63)*k/100)<<5)|((c&31)*k/100);
        }
    }
    live_at=now();lv_obj_invalidate(root);
}
static void receive(void){
    static char line[320];
    static int used;
    static char buf[2048];
    if(pending&&now()-started>900)pending=filled=used=0;
    int n=usb_serial_jtag_read_bytes(buf,sizeof buf,0);
    for(int i=0;i<n;i++){
        if(pending){
            jpeg[filled++]=(uint8_t)buf[i];
            if(!--pending)display_live();
            continue;
        }
        if(buf[i]!='\n'){
            if(used<sizeof line-1)line[used++]=buf[i];
            continue;
        }
        line[used]=0;used=0;
        int seq,s,step,v,h,a,r,wait;
        if(!strncmp(line,"FOCUS ",6)){
            snprintf(focus,sizeof focus,"%.46s",line+6);
            if(!picking&&panel_mode==NORMAL&&page==GLOBE&&strcmp(lv_label_get_text(bearing),focus))
                lv_label_set_text(bearing,focus);
            continue;
        }
        if(sscanf(line,"PICK %d %d",&seq,&v)==2&&seq==scene&&role==CONDUCTOR&&
           !picking&&panel_mode==NORMAL&&page==GLOBE&&v>=0&&v<MISSIONS){
            mission=v;show_panel(LAUNCH);continue;
        }
        if(!strcmp(line,"WIFI")&&!pressing){start_setup();continue;}
        int token,offset;
        if(sscanf(line,"HEARD %d %d %d %n",&seq,&s,&token,&offset)==3&&panel_mode==THINK&&
            scene==seq&&s==role&&token==turn){
            char *body=line+offset,*bar=strchr(body,'|');
            if(bar&&bar!=body){
                *bar=0;snprintf(transcript,sizeof transcript,"%.96s",body);
                snprintf(action_text,sizeof action_text,"%.59s",bar+1);show_panel(REVIEW);
            }else show_panel(RETRY);
            continue;
        }
        if(!strncmp(line,"PAIR ",5)){ota_pair(line+5);memset(line,0,sizeof line);continue;}
        if(sscanf(line,"FPV %d",&v)==1&&v>0&&v<=16384){
            if(!jpeg)jpeg=heap_caps_malloc(16384,MALLOC_CAP_SPIRAM);
            if(jpeg){pending=v;filled=0;started=now();}
            continue;
        }
        if(sscanf(line,"RANGE %d",&range_m)==1)continue;
        if(!strcmp(line,"SENT")){sent_at=now();continue;}
        // USB bench check of the rendered frame before byte swapping for QSPI.
        if(!strcmp(line,"FRAME")&&capture&&!pressing&&panel_mode==NORMAL){
            lv_refr_now(NULL);
            usb_serial_jtag_write_bytes("RGB565 466 466\n",15,100);
            for(int offset=0;offset<W*W;offset+=400){
                int n=W*W-offset>400?400:W*W-offset;
                if(usb_serial_jtag_write_bytes(capture+offset,n*2,250)!=n*2)break;
            }
            continue;
        }
        if(sscanf(line,"DEST %d",&v)==1&&v>=-1&&v<MISSIONS-FIRST_FLIGHT){next_route=v;continue;}
        if(sscanf(line,"STUDY %d",&v)==1&&v>=-1&&v<FIRST_FLIGHT-4){next_study=v;continue;}
        if(sscanf(line,"PAGE %d",&v)==1&&study<0&&v>=0&&v<6&&!pressing&&panel_mode==NORMAL){
            page=v;draw();continue;
        }
        int assigned,mask,start;
        if(sscanf(line,"VOTES %d %d %d %d",&counts[0],&counts[1],&counts[2],&counts[3])==4){
            update();continue;
        }
        if(sscanf(line,"CREW %d %d %d",&assigned,&mask,&start)==3 &&
           assigned>=-1&&assigned<ROLES&&start>=0&&start<ROLES){
            bool change=!crew||assigned!=role;
            bool redraw=change||(picking&&mask!=taken);
            if(change){
                if(panel_mode!=WIFI_SETUP)close_panel();
                crew=true; role=assigned; picking=role<0;
                selected=picking?start:role; page=home();
                pressing=steering=false;
            }
            taken=mask;
            if(redraw)draw();
            continue;
        }
        if(sscanf(line,"ASTRO1 %d %d %d %d %d %d %d %d",&seq,&s,&step,&v,&h,&a,&r,&wait)!=8)continue;
        if(seq<1||s<0||s>3||step<0||step>2||a<0||a>359)continue;
        bool change=scene!=seq||stage!=step||!linked||study!=next_study||route!=next_route;
        received=now();linked=true;speed=v;alt=h;angle=a;ack=r;busy=wait;
        if(change){
            pressing=steering=false;
            if(panel_mode!=WIFI_SETUP)close_panel();
            scene=seq;stage=step;site=s;study=next_study;route=next_route;choice=0;page=home();
            draw();
        }else update();
    }
}
static uint32_t last,command,began,tap_at;
static int x,y,sx,sy,tap_scene,tap_role,tap_panel;
static bool ignore_touch,moved,zoomed;
static int gx,gy,span;
static void release_touch(void){
        if(held_talk){
            held_talk=false;
            if(panel_mode==LISTEN)speech_done(true);
        }else if(panel_mode==BROWSE||panel_mode==LAUNCH){
            if(sy>380){close_panel();draw();}
            else if(panel_mode==LAUNCH){
                if(linked&&role==CONDUCTOR&&abs(x-sx)<45&&abs(y-sy)<45)send_msg('J',mission,0);
                close_panel();draw();
            }else if(abs(y-sy)>60||abs(x-sx)>45||sx<80||sx>386){
                int step=abs(y-sy)>abs(x-sx)&&abs(y-sy)>60?(y<sy?10:-10):
                    (abs(x-sx)>45?x<sx:sx>386)?1:-1;
                if(abs(step)==10&&abs(sx-233)>110)step*=10;
                mission=(mission+MISSIONS+step)%MISSIONS;draw();
            }else show_panel(LAUNCH);
        }else if(panel_mode!=NORMAL){
            if(panel_mode==REVIEW&&sy<365)send_msg('T',turn,0);
            if(sy>=365||panel_mode==WIFI_SETUP||panel_mode==REVIEW){close_panel();draw();}
        }else if(!zoomed&&!moved&&sy>=370&&abs(sx-233)<75&&last-began>=1800){
            start_setup();
        }else if(picking){
            if(abs(x-sx)>45||sx<85||sx>381){
                bool next=abs(x-sx)>45?x<sx:sx>381;
                selected=(selected+(next?1:ROLES-1))%ROLES;
                draw();
            }else if(linked&&abs(y-sy)<45){
                if(sy>385&&role>=0)send_msg('R',-1,0);
                else if(selected==role){picking=false;page=home();draw();}
                else if(!(taken&(1<<selected)))send_msg('R',selected,0);
            }
        }else if(page==GLOBE){
            if(zoomed)return;
            if(moved||abs(x-sx)>15||abs(y-sy)>15){
                if(gx!=x||gy!=y)send_msg('G',x-gx,y-gy);
            }else if(sy<108){mission=0;show_panel(BROWSE);}
            else if(sy>=370&&abs(sx-233)<95)show_panel(ASK);
            else if(sy>296&&abs(sx-233)>100)send_msg('Z',sx>233?100:-100,0);
            else send_msg('K',sx-233,sy-233);
        }else if(steering){
            steering=false;send_msg('S',0,0);lv_obj_add_flag(cursor,LV_OBJ_FLAG_HIDDEN);
        }else if(sy<75&&y<75&&last-began>=1200){
            arm_voice(sx>=233);
            update();
        }else if(role==CONDUCTOR&&page==EXPLORE&&sy>=60&&sy<109&&y<109&&last-began<800){
            mission=route>=0?FIRST_FLIGHT+route:study>=0?study+4:stage?site:choice;show_panel(BROWSE);
        }else if(crew&&sy<75&&y<75){
            selected=role; picking=true;draw();
        }else if(crew&&linked&&sy>=370&&abs(sx-233)<64&&mode==OFF){
            show_panel(ASK);
        }else if(sy>=370){
            if(study>=0)return;
            int pages=role==COMMS?7:6;
            page=(page+(sx<233?pages-1:1))%pages;draw();
        }else if(page==RADIO){
            if(abs(x-sx)>45||sx<85||sx>381){
                bool next=abs(x-sx)>45?x<sx:sx>381;
                signal_id=(signal_id+(next?1:3))%4;sent_at=0;draw();
            }else if(linked&&abs(y-sy)<45)send_msg('M',signal_id,0);
        }else if(page==EXPLORE){
            int count=stage==0?4:stage==1?2:1;
            if(abs(x-sx)>45||sx<70||sx>396){
                int next=abs(x-sx)>45?x<sx:sx>396;
                choice=(choice+count+(next?1:-1))%count;
                if(!stage)site=choice;
                draw();
            }else if(linked&&abs(y-sy)<45)send_msg('V',choice,0);
        }else if(abs(x-sx)>50){
            page=(page+(x<sx?1:5))%6;draw();
        }
}
static void input(void){
    int u,v;
    bool down=read_touch(&u,&v);
    uint32_t t=now();
    if(ignore_touch){
        if(down)last=t;
        else if(t-last>70)ignore_touch=false;
        return;
    }
    if(tap_at){
        if(scene!=tap_scene||role!=tap_role||panel_mode!=tap_panel||!linked||picking)tap_at=0;
        else if(t-tap_at>325||(down&&(abs(u-sx)>72||abs(v-sy)>72))){
            tap_at=0;release_touch();
        }else if(down){
            tap_at=0;last=t;contacts++;ignore_touch=true;
            if(mode!=OFF)stop_voice(false);
            close_panel();selected=role;picking=true;draw();return;
        }
    }
    if(down){
        x=u;y=v;last=t;
        if(!pressing){
            pressing=true;began=t;contacts++;sx=gx=x;sy=gy=y;command=0;
            moved=zoomed=false;span=0;
        }
        if(!picking&&panel_mode==NORMAL&&page==GLOBE){
            if(pinch>20){
                zoomed=true;
                if(!span)span=pinch;
                if(t-command>=64&&abs(span-pinch)>3){
                    send_msg('Z',(int)(145*log2f((float)pinch/span)),0);
                    span=pinch;command=t;
                }
            }else if(!zoomed&&t-command>=64&&(abs(x-gx)>8||abs(y-gy)>8)){
                moved=true;send_msg('G',x-gx,y-gy);gx=x;gy=y;command=t;
            }
        }
        if(!held_talk&&(panel_mode==ASK||panel_mode==RETRY)&&sy<365&&linked&&mode==OFF&&t-began>=210){
            held_talk=true;blocks=0;turn=(turn+1)%1000000;
            if(voice_capture_start(bus)){last_audio=now();show_panel(LISTEN);}
            else show_panel(RETRY);
        }
        if(!steering&&panel_mode==NORMAL&&pilot()&&!picking&&(page==FLY||page==DRIVE)
           &&sy>=75&&sy<370&&stage&&linked&&(t-began>=180||abs(x-sx)>18||abs(y-sy)>18))steering=true;
        if(steering&&last-command>=85){
            command=last;
            float dx=x-233,dy=233-y,mag=hypotf(dx,dy);
            float scale=mag<20?0:100/fmaxf(133,mag);
            lv_obj_remove_flag(cursor,LV_OBJ_FLAG_HIDDEN);
            lv_obj_align(cursor,LV_ALIGN_CENTER,dx*scale,-dy*scale);
            send_msg(page==FLY?'F':'D',dx*scale,dy*scale);
        }
    }else if(pressing&&t-last>70){
        pressing=false;
        if(crew&&role>=0&&!picking&&!steering&&!held_talk&&!moved&&!zoomed&&last-began<280&&
           abs(x-sx)<36&&abs(y-sy)<36){
            tap_at=t;tap_scene=scene;tap_role=role;tap_panel=panel_mode;
        }else release_touch();
    }
}
void app_main(void){
    hardware();ota_init();root=lv_screen_active();draw();
    uint32_t beat=0;
    for(;;){
        receive();input();
        if(linked&&now()-received>2400){
            if(panel_mode!=WIFI_SETUP)close_panel();
            linked=false;crew=picking=false;role=-1;speed=0;busy=false;pressing=steering=false;draw();
        }
        poll_voice();speech_poll();
        static uint32_t refresh;
        if(now()-refresh>160){refresh=now();update();}
        lv_timer_handler();
        if(now()-beat>1000){beat=now();send_msg('H',site,stage);ota_status();}
        DELAY(8);
    }
}
