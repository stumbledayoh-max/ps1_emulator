TARGET = ps5_dashboard
OBJS = main.o

CFLAGS = -O2 -G0 -Wall -Wextra -Wno-unused-parameter -ffast-math -I/tmp/pspdev/psp/include
CXXFLAGS = $(CFLAGS) -fno-exceptions -fno-rtti
ASFLAGS = $(CFLAGS)

BUILD_PRX = 1
PSP_FW_VERSION = 500

LIBDIR = /tmp/pspdev/psp/lib
LIBS = -lintrafont_psp -lpng -lz -lpspgu -lpspgum -lpspaudiolib -lpspaudio -lpsprtc -lpsppower -lpspctrl -lpspdisplay -lm

PSPSDK = /tmp/pspdev/psp/sdk
include $(PSPSDK)/lib/build.mak
