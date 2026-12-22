#include "voice_ble.h"
#include <stdatomic.h>
#include <string.h>
#include "esp_random.h"
#include "esp_timer.h"
#include "nvs_flash.h"
#include "nimble/nimble_port.h"
#include "nimble/nimble_port_freertos.h"
#include "host/ble_hs.h"
#include "host/ble_sm.h"
#include "host/util/util.h"
#include "services/gap/ble_svc_gap.h"
#include "services/gatt/ble_svc_gatt.h"

static const ble_uuid128_t service=BLE_UUID128_INIT(
    0x00,0xc7,0xc4,0x4e,0xe3,0x6c,0x51,0xa7,0x33,0x4b,0xe8,0xed,0x5a,0x0e,0xb8,0x03);
static const ble_uuid128_t port=BLE_UUID128_INIT(
    0xf3,0x6b,0x10,0x9d,0x66,0xf2,0xa9,0xa1,0x12,0x41,0x68,0x38,0xdb,0xe5,0x72,0x77);
static uint16_t attribute;
static atomic_int connection=ATOMIC_VAR_INIT(-1);
static atomic_bool enabled,subscribed,synced;
static uint8_t address;
static const char name[]="Atlas MIDI";

// Wi-Fi setup has its own time-limited, authenticated GATT service.
static const ble_uuid128_t wifi_uuid=BLE_UUID128_INIT(
    0x81,0xe4,0x7a,0xb8,0x9c,0xe2,0x21,0x96,0x78,0x44,0x12,0xa0,0x01,0x00,0x75,0xa1);
static const ble_uuid128_t join_uuid=BLE_UUID128_INIT(
    0x81,0xe4,0x7a,0xb8,0x9c,0xe2,0x21,0x96,0x78,0x44,0x12,0xa0,0x02,0x00,0x75,0xa1);
static atomic_bool setup,queued;
static atomic_int code=ATOMIC_VAR_INIT(-1);
static uint8_t incoming[130];
static unsigned have;
static char setup_name[26];
extern void ota_pair(char *);
extern void ota_info(char *,size_t);
static int access_setup(uint16_t conn,uint16_t attr,struct ble_gatt_access_ctxt *ctx,void *arg){
    struct ble_gap_conn_desc peer;
    if(!setup||!enabled||ble_gap_conn_find(conn,&peer)||
       !peer.sec_state.encrypted||!peer.sec_state.authenticated)return BLE_ATT_ERR_INSUFFICIENT_AUTHEN;
    if(ctx->op==BLE_GATT_ACCESS_OP_READ_CHR){
        char info[112];ota_info(info,sizeof info);
        return os_mbuf_append(ctx->om,info,strlen(info))?BLE_ATT_ERR_INSUFFICIENT_RES:0;
    }
    uint8_t packet[20];
    int len=OS_MBUF_PKTLEN(ctx->om);
    if(queued||len<2||len>20||os_mbuf_copydata(ctx->om,0,len,packet))return BLE_ATT_ERR_INVALID_ATTR_VALUE_LEN;
    if(packet[0]==0)have=0;
    if(packet[0]!=have||have+len-1>sizeof incoming)return BLE_ATT_ERR_INVALID_OFFSET;
    memcpy(incoming+have,packet+1,len-1);
    have+=len-1;
    if(have<2||incoming[0]<1||incoming[0]>32||incoming[1]<8||incoming[1]>63||
       have>34+incoming[0]+incoming[1])return BLE_ATT_ERR_INVALID_ATTR_VALUE_LEN;
    if(have==34+incoming[0]+incoming[1])queued=true;
    return 0;
}
void setup_ble_poll(void){
    if(!queued)return;
    char line[264];int pos=0;
    for(int i=2;i<have;i++){
        if(i==2+incoming[0]||i==2+incoming[0]+incoming[1])line[pos++]=' ';
        pos+=sprintf(line+pos,"%02x",incoming[i]);
    }
    ota_pair(line);
    memset(line,0,sizeof line);memset(incoming,0,sizeof incoming);
    have=0;code=-1;queued=false;
}
bool setup_ble_active(void){return setup&&enabled;}
int setup_ble_code(void){return code;}
// No inbound commands. Clients may read an empty value or write without response.
static int access_port(uint16_t conn,uint16_t attr,struct ble_gatt_access_ctxt *ctx,void *arg){
    return 0;
}
static const struct ble_gatt_svc_def services[]={
    {.type=BLE_GATT_SVC_TYPE_PRIMARY,.uuid=&wifi_uuid.u,
     .characteristics=(struct ble_gatt_chr_def[]){
        {.uuid=&join_uuid.u,.access_cb=access_setup,
         .flags=BLE_GATT_CHR_F_READ|BLE_GATT_CHR_F_WRITE|BLE_GATT_CHR_F_READ_AUTHEN|
                BLE_GATT_CHR_F_WRITE_AUTHEN|BLE_GATT_CHR_F_READ_ENC|BLE_GATT_CHR_F_WRITE_ENC},
        {0}}},
    {.type=BLE_GATT_SVC_TYPE_PRIMARY,.uuid=&service.u,
     .characteristics=(struct ble_gatt_chr_def[]){
        {.uuid=&port.u,.access_cb=access_port,.val_handle=&attribute,
         .flags=BLE_GATT_CHR_F_READ|BLE_GATT_CHR_F_WRITE_NO_RSP|BLE_GATT_CHR_F_NOTIFY},
        {0}}},
    {0}
};
static void advertise(void);
static int gap(struct ble_gap_event *event,void *arg){
    switch(event->type){
    case BLE_GAP_EVENT_PASSKEY_ACTION:
        if(setup&&enabled&&event->passkey.params.action==BLE_SM_IOACT_DISP){
            code=esp_random()%1000000;
            struct ble_sm_io io={.action=BLE_SM_IOACT_DISP,.passkey=code};
            ble_sm_inject_io(event->passkey.conn_handle,&io);
        }
        break;
    case BLE_GAP_EVENT_ENC_CHANGE:
        code=-1;
        break;
    case BLE_GAP_EVENT_CONNECT:
        if(event->connect.status){advertise();break;}
        connection=event->connect.conn_handle;
        if(!enabled)ble_gap_terminate(connection,BLE_ERR_REM_USER_CONN_TERM);
        break;
    case BLE_GAP_EVENT_DISCONNECT:
        subscribed=false;
        code=-1;
        connection=-1;
        enabled=false; // require a fresh physical action before another central
        break;
    case BLE_GAP_EVENT_SUBSCRIBE:
        if(event->subscribe.attr_handle==attribute)subscribed=event->subscribe.cur_notify;
        break;
    }
    return 0;
}
static void advertise(void){
    if(!enabled||!synced||connection>=0)return;
    struct ble_hs_adv_fields fields={.flags=BLE_HS_ADV_F_DISC_GEN|BLE_HS_ADV_F_BREDR_UNSUP,
        .uuids128=setup?&wifi_uuid:&service,.num_uuids128=1,.uuids128_is_complete=1};
    const char *advertised=setup?setup_name:name;
    struct ble_hs_adv_fields response={.name=(const uint8_t*)advertised,.name_len=strlen(advertised),.name_is_complete=1};
    struct ble_gap_adv_params params={.conn_mode=BLE_GAP_CONN_MODE_UND,.disc_mode=BLE_GAP_DISC_MODE_GEN};
    if(ble_gap_adv_set_fields(&fields)||ble_gap_adv_rsp_set_fields(&response)||
       ble_gap_adv_start(address,NULL,BLE_HS_FOREVER,&params,gap,NULL))enabled=false;
}
static void sync_host(void){
    if(ble_hs_util_ensure_addr(0)||ble_hs_id_infer_auto(0,&address))return;
    synced=true;
    advertise();
}
static void host(void *arg){
    nimble_port_run();
    nimble_port_freertos_deinit();
}
static bool start(bool wifi){
    static bool initialized;
    if(connection>=0||enabled||queued)return false;
    setup=wifi;code=-1;have=0;
    if(wifi){
        char info[112];ota_info(info,sizeof info);
        snprintf(setup_name,sizeof setup_name,"Astrolabe %.6s",info+6);
    }
    if(!initialized){
        if(nvs_flash_init()!=ESP_OK||nimble_port_init()!=ESP_OK)return false;
        ble_svc_gap_init();
        ble_svc_gatt_init();
        if(ble_svc_gap_device_name_set(name)||ble_gatts_count_cfg(services)||ble_gatts_add_svcs(services))return false;
        ble_hs_cfg.sm_io_cap=BLE_HS_IO_DISPLAY_ONLY;
        ble_hs_cfg.sm_mitm=1;
        ble_hs_cfg.sm_sc=1;
        ble_hs_cfg.sync_cb=sync_host;
        initialized=true;
        enabled=true;
        nimble_port_freertos_init(host);
    }else{
        enabled=true;
        advertise();
    }
    return enabled;
}
bool setup_ble_open(void){return start(true);}
bool voice_ble_open(void){return start(false);}
bool voice_ble_ready(void){return !setup&&enabled&&subscribed&&connection>=0;}
void voice_ble_close(void){
    enabled=false;
    subscribed=false;
    if(!synced)return;
    ble_gap_adv_stop();
    if(connection>=0)ble_gap_terminate(connection,BLE_ERR_REM_USER_CONN_TERM);
}
bool voice_ble_send(uint8_t status,uint8_t a,uint8_t b){
    if(!voice_ble_ready())return false;
    uint32_t ms=esp_timer_get_time()/1000;
    uint8_t msg[]={0x80|((ms>>7)&63),0x80|(ms&127),status,a,b};
    struct os_mbuf *packet=ble_hs_mbuf_from_flat(msg,sizeof(msg));
    return packet&&ble_gatts_notify_custom(connection,attribute,packet)==0;
}
