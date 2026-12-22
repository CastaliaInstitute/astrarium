// Waveshare 175C ES7210 route, preserving both standard I2S slots.
#include "voice_capture.h"
#include "driver/i2s_std.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include <string.h>
static i2s_chan_handle_t rx;
static i2c_master_dev_handle_t adc;
static int16_t frame[2*VOICE_FRAMES];
static size_t used;
static bool put(i2c_master_dev_handle_t dev,uint8_t reg,uint8_t val){
    uint8_t bytes[]={reg,val};
    return i2c_master_transmit(dev,bytes,2,40)==ESP_OK;
}
static bool get(i2c_master_dev_handle_t dev,uint8_t reg,uint8_t *val){
    return i2c_master_transmit_receive(dev,&reg,1,val,1,40)==ESP_OK;
}
static bool attach(i2c_master_bus_handle_t bus,int address,i2c_master_dev_handle_t *handle){
    i2c_device_config_t cfg={.dev_addr_length=I2C_ADDR_BIT_LEN_7,.device_address=address,.scl_speed_hz=100000};
    return i2c_master_bus_add_device(bus,&cfg,handle)==ESP_OK;
}
static bool power(i2c_master_bus_handle_t bus){
    i2c_master_dev_handle_t pmu;
    if(!attach(bus,0x34,&pmu))return false;
    uint8_t id,voltage,mask;
    // AXP2101 ALDO1 A3V3, preserve other rails.
    bool ok=get(pmu,3,&id)&&id==0x4a&&get(pmu,0x92,&voltage)&&get(pmu,0x90,&mask)
        &&put(pmu,0x92,(voltage&0xe0)|28)&&put(pmu,0x90,mask|1);
    i2c_master_bus_rm_device(pmu);
    vTaskDelay(pdMS_TO_TICKS(30));
    return ok;
}
void voice_capture_stop(void){
    if(adc){put(adc,6,7);i2c_master_bus_rm_device(adc);adc=NULL;}
    if(rx){i2s_channel_disable(rx);i2s_del_channel(rx);rx=NULL;}
    memset(frame,0,sizeof(frame));used=0;
}
bool voice_capture_start(i2c_master_bus_handle_t bus){
    if(!power(bus)||i2c_master_probe(bus,0x40,40)!=ESP_OK||!attach(bus,0x40,&adc))return false;
    i2s_chan_config_t chan=I2S_CHANNEL_DEFAULT_CONFIG(I2S_NUM_0,I2S_ROLE_MASTER);
    chan.dma_frame_num=160;
    i2s_std_config_t cfg={
        .clk_cfg=I2S_STD_CLK_DEFAULT_CONFIG(16000),
        .slot_cfg=I2S_STD_PHILIPS_SLOT_DEFAULT_CONFIG(I2S_DATA_BIT_WIDTH_16BIT,I2S_SLOT_MODE_STEREO),
        .gpio_cfg={.mclk=16,.bclk=9,.ws=45,.din=10,.dout=I2S_GPIO_UNUSED}
    };
    if(i2s_new_channel(&chan,NULL,&rx)!=ESP_OK||i2s_channel_init_std_mode(rx,&cfg)!=ESP_OK||
        i2s_channel_enable(rx)!=ESP_OK)goto fail;
    static const uint8_t route[][2]={
        {0,0xff},{0,0x41},{9,0x30},{10,0x30},{0x23,0x2a},{0x22,0x0a},
        {8,0},{0x11,0x60},{0x12,0},{1,0x14},{2,0xc1},{4,1},{5,0},{6,0},{7,0x20},
        {0x40,0xc3},{0x41,0x70},{0x43,0x1a},{0x44,0x1a},{0x47,0},{0x48,0},{0x4b,0},
        {0,0x71},{0,0x41}
    };
    for(int i=0;i<sizeof(route)/2;i++)if(!put(adc,route[i][0],route[i][1]))goto fail;
    return true;
fail:
    voice_capture_stop();
    return false;
}
int voice_capture_read(int16_t **pcm){
    size_t got=0;
    esp_err_t rc=i2s_channel_read(rx,((uint8_t*)frame)+used,sizeof(frame)-used,&got,0);
    if(rc!=ESP_OK&&rc!=ESP_ERR_TIMEOUT)return -1;
    used+=got;
    if(used<sizeof(frame))return 0;
    used=0;*pcm=frame;return 1;
}
