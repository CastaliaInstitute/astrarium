#!/bin/sh
set -eu
z=$(find .build/env -name zig -type f |head -1)
s=${SDK:-.build/sdk}
n=$s/modules/nrfx
g=$s/components/proprietary_rf/gzll
t=.build/tinyusb/src
"$z" cc -target thumb-freestanding-eabihf -mcpu=cortex_m4 -g -Oz -ffreestanding -fno-builtin -ffunction-sections -fdata-sections \
 -DNRF52840_XXAA -D__STARTUP_CLEAR_BSS -D__START=main -I. -Ifreestanding -I$t -I$t/../hw/bsp/nrf -I$n -I$n/mdk -I$n/hal -I$n/drivers/src -I$s/components/toolchain/cmsis/include -I$g \
 -Wl,--gc-sections -Tapp.ld -Wl,-e,Reset_Handler -o .build/app.elf \
 $n/mdk/gcc_startup_nrf52840.S $n/mdk/system_nrf52840.c main.c usb.c runtime.c \
 $t/tusb.c $t/common/tusb_fifo.c $t/device/usbd*.c $t/class/cdc/cdc_device.c $t/class/hid/hid_device.c $t/portable/nordic/nrf5x/dcd_nrf5x.c $g/gcc/gzll_nrf52840_gcc.a
.build/env/bin/python pack.py
