// Physical USB pairing. Only an authenticated, verified inactive-slot image can boot.
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include "driver/usb_serial_jtag.h"
#include "esp_ota_ops.h"
#include "esp_http_server.h"
#include "esp_wifi.h"
#include "esp_random.h"
#include "esp_mac.h"
#include "mbedtls/md.h"
#include "mbedtls/sha256.h"
#include "mbedtls/constant_time.h"
#include "nvs_flash.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

typedef struct { wifi_sta_config_t station; unsigned char key[32]; } pairing_t;
static pairing_t pair;
static char nonce[33],identity[13],address[20]="-";
static bool active;
static httpd_handle_t http;
static void hex(char *s,const unsigned char *v,int len){
    for(int i=0;i<len;i++)sprintf(s+2*i,"%02x",v[i]);
}
static int unhex(const char *s,unsigned char *out,int cap){
    int n=strlen(s);
    if(!n||n%2||n>2*cap||strspn(s,"0123456789abcdef")!=n)return -1;
    for(int i=0;i<n/2;i++)sscanf(s+2*i,"%2hhx",&out[i]);
    return n/2;
}
static void challenge(void){
    uint8_t bytes[16];esp_fill_random(bytes,sizeof bytes);hex(nonce,bytes,16);
}
static esp_err_t info(httpd_req_t *r){
    char buf[200],sha[65];
    hex(sha,esp_app_get_description()->app_elf_sha256,32);
    snprintf(buf,sizeof buf,"{\"id\":\"%s\",\"nonce\":\"%s\",\"build\":\"%s\"}",identity,nonce,sha);
    return httpd_resp_sendstr(r,buf);
}
static esp_err_t install(httpd_req_t *r){
    char digest[65],signature[65],msg[110];
    unsigned char want[32],mac[32],given[32],actual[32];
    const esp_partition_t *slot=esp_ota_get_next_update_partition(NULL);
    if(!slot||r->content_len<256||r->content_len>slot->size||
       httpd_req_get_hdr_value_str(r,"X-Image",digest,sizeof digest)!=ESP_OK||
       httpd_req_get_hdr_value_str(r,"X-Proof",signature,sizeof signature)!=ESP_OK||
       unhex(digest,want,32)!=32||unhex(signature,given,32)!=32)return ESP_FAIL;
    int n=snprintf(msg,sizeof msg,"%s:%s",nonce,digest);
    if(mbedtls_md_hmac(mbedtls_md_info_from_type(MBEDTLS_MD_SHA256),pair.key,32,
        (unsigned char*)msg,n,mac)||mbedtls_ct_memcmp(mac,given,32))return ESP_FAIL;
    challenge();
    esp_ota_handle_t handle;
    if(esp_ota_begin(slot,r->content_len,&handle)!=ESP_OK)return ESP_FAIL;
    mbedtls_sha256_context ctx;
    mbedtls_sha256_init(&ctx);
    int remaining=r->content_len;
    bool ok=!mbedtls_sha256_starts(&ctx,0);
    static unsigned char buf[2048];
    while(ok&&remaining>0){
        int count=httpd_req_recv(r,(char*)buf,remaining>sizeof buf?sizeof buf:remaining);
        if(count<=0||mbedtls_sha256_update(&ctx,buf,count)||esp_ota_write(handle,buf,count)!=ESP_OK)ok=false;
        else remaining-=count;
    }
    ok=ok&&!mbedtls_sha256_finish(&ctx,actual)&&!memcmp(actual,want,32);
    mbedtls_sha256_free(&ctx);
    if(!ok){esp_ota_abort(handle);return ESP_FAIL;}
    esp_app_desc_t desc;
    if(esp_ota_end(handle)!=ESP_OK||esp_ota_get_partition_description(slot,&desc)!=ESP_OK||
       strcmp(desc.project_name,"astrarium")||esp_ota_set_boot_partition(slot)!=ESP_OK)return ESP_FAIL;
    httpd_resp_sendstr(r,"rebooting");
    vTaskDelay(pdMS_TO_TICKS(450));esp_restart();
    return ESP_OK;
}
static void network(void *arg,esp_event_base_t base,int32_t event,void *data){
    if(base==WIFI_EVENT){
        strcpy(address,"-");esp_wifi_connect();return;
    }
    ip_event_got_ip_t *ip=data;
    if(!http){
        httpd_config_t cfg=HTTPD_DEFAULT_CONFIG();
        cfg.server_port=8075;cfg.stack_size=8192;cfg.lru_purge_enable=true;
        challenge();
        if(httpd_start(&http,&cfg)!=ESP_OK)return;
        const httpd_uri_t get={.uri="/device",.method=HTTP_GET,.handler=info};
        const httpd_uri_t post={.uri="/update",.method=HTTP_POST,.handler=install};
        httpd_register_uri_handler(http,&get);httpd_register_uri_handler(http,&post);
    }
    snprintf(address,sizeof address,IPSTR,IP2STR(&ip->ip_info.ip));
}
static void connect_board(void){
    if(!active){
        wifi_init_config_t init=WIFI_INIT_CONFIG_DEFAULT();
        init.nvs_enable=0;
        if(esp_netif_init()!=ESP_OK||esp_event_loop_create_default()!=ESP_OK)return;
        esp_netif_create_default_wifi_sta();
        if(esp_wifi_init(&init)!=ESP_OK)return;
        esp_event_handler_register(WIFI_EVENT,WIFI_EVENT_STA_DISCONNECTED,network,NULL);
        esp_event_handler_register(IP_EVENT,IP_EVENT_STA_GOT_IP,network,NULL);
        esp_wifi_set_storage(WIFI_STORAGE_RAM);esp_wifi_set_mode(WIFI_MODE_STA);
        active=true;
    }else esp_wifi_stop();
    wifi_config_t cfg={.sta=pair.station};
    if(esp_wifi_set_config(WIFI_IF_STA,&cfg)==ESP_OK&&esp_wifi_start()==ESP_OK)esp_wifi_connect();
}
void ota_init(void){
    uint8_t mac[6];esp_read_mac(mac,ESP_MAC_WIFI_STA);hex(identity,mac,6);
    nvs_handle_t nv;
    if(nvs_flash_init()!=ESP_OK||nvs_open("astro_crew",NVS_READONLY,&nv)!=ESP_OK)return;
    size_t n=sizeof pair;
    bool ready=nvs_get_blob(nv,"pair",&pair,&n)==ESP_OK&&n==sizeof pair;
    nvs_close(nv);
    if(ready)connect_board();
}
void ota_pair(char *line){
    char *save=NULL,*ssid=strtok_r(line," ",&save),*pass=strtok_r(NULL," ",&save),*key=strtok_r(NULL," ",&save);
    pairing_t next={0};
    if(!ssid||!pass||!key||unhex(ssid,next.station.ssid,32)<1||
       unhex(pass,next.station.password,63)<8||unhex(key,next.key,32)!=32)return;
    next.station.threshold.authmode=WIFI_AUTH_WPA2_PSK;
    nvs_handle_t nv;
    if(nvs_open("astro_crew",NVS_READWRITE,&nv)!=ESP_OK)return;
    bool ok=nvs_set_blob(nv,"pair",&next,sizeof next)==ESP_OK&&nvs_commit(nv)==ESP_OK;
    nvs_close(nv);
    if(ok){pair=next;connect_board();}
}
void ota_status(void){
    char text[148],sha[65];hex(sha,esp_app_get_description()->app_elf_sha256,32);
    int len=snprintf(text,sizeof text,"BOARD %s %s %s\n",identity,address,sha);
    usb_serial_jtag_write_bytes(text,len,pdMS_TO_TICKS(6));
}
void ota_info(char *out,size_t capacity){
    char sha[65];hex(sha,esp_app_get_description()->app_elf_sha256,32);
    snprintf(out,capacity,"%s %s %s",identity,address,sha);
}
