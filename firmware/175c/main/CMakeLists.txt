set(LCD "${ASTROLABE}/components/espressif__esp_lcd_co5300")
idf_component_register(SRCS "main.c" "crew_ota.c" "voice_ble.c" "voice_capture.c" "voice_pitch.c" "${LCD}/esp_lcd_co5300.c" "${LCD}/esp_lcd_co5300_spi.c" "${LCD}/esp_lcd_co5300_mipi.c"
    INCLUDE_DIRS "." "${LCD}/include" "${LCD}/priv_include"
    REQUIRES app_update esp_wifi esp_http_server mbedtls bt nvs_flash esp_driver_i2s lvgl__lvgl esp_lcd driver esp_timer json esp_psram)
target_compile_definitions(${COMPONENT_LIB} PRIVATE ESP_LCD_CO5300_VER_MAJOR=1 ESP_LCD_CO5300_VER_MINOR=0 ESP_LCD_CO5300_VER_PATCH=2)
target_add_binary_data(${COMPONENT_LIB} "views.bin" BINARY)
target_add_binary_data(${COMPONENT_LIB} "maps.bin" BINARY)
