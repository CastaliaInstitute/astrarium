ENTRY(Reset_Handler)
MEMORY {
 FLASH (rx) : ORIGIN = 0x1000, LENGTH = 0xe3000
 RAM (rwx) : ORIGIN = 0x20000008, LENGTH = 0x3fff8
}
SECTIONS {
 .text : { KEEP(*(.isr_vector)) *(.text*) *(.rodata*) . = ALIGN(8); } > FLASH
 .ARM.exidx : { *(.ARM.exidx*) } > FLASH
 .data : { __data_start__ = .; *(.data*) . = ALIGN(8); } > RAM AT> FLASH
 __etext = LOADADDR(.data);
 .bss (NOLOAD) : { __bss_start__ = .; *(.bss*) *(COMMON) . = ALIGN(8); __bss_end__ = .; } > RAM
 __StackTop = 0x20040000;
 ASSERT(__bss_end__ < 0x2003c000, "RAM overflow")
 /DISCARD/ : { *(.stack*) *(.heap*) }
}
