/*
 * PsEng — plataforma PSP (PSPSDK).
 * Renderiza em RAM e copia para a VRAM (0x44000000, 512 px de stride, 8888)
 * com troca de framebuffer duplo. Entrada: direcional + analógico (digital).
 *
 * AVISO: escrito contra a API pública do PSPSDK; ainda não compilado no sandbox
 * (o SDK não está instalado). Validar com `make` no PSPSDK.
 */
#include <pspkernel.h>
#include <pspdisplay.h>
#include <pspctrl.h>
#include <pspdebug.h>
#include "pseng.h"

PSP_MODULE_INFO("PsEng Game", 0, 1, 0);
PSP_MAIN_THREAD_ATTR(PSP_THREAD_ATTR_USER);

#define VRAM_BASE  ((void *)0x44000000)
#define VRAM_STRIDE 512
#define VRAM_BUF2  ((void *)(0x44000000 + VRAM_STRIDE * 272 * 4))

static void *g_back = VRAM_BASE;
static void *g_front = VRAM_BUF2;

static int exit_callback(int arg1, int arg2, void *common)
{
    sceKernelExitGame();
    return 0;
}

static int callback_thread(SceSize args, void *argp)
{
    int cbid = sceKernelCreateCallback("Exit Callback", exit_callback, NULL);
    sceKernelRegisterExitCallback(cbid);
    sceKernelSleepThreadCB();
    return 0;
}

static void setup_callbacks(void)
{
    int thid = sceKernelCreateThread("update_thread", callback_thread, 0x11, 0xFA0, 0, NULL);
    if (thid >= 0) sceKernelStartThread(thid, 0, 0);
}

void pse_platform_init(int width, int height)
{
    (void)width; (void)height;
    setup_callbacks();
    sceCtrlSetSamplingCycle(0);
    sceCtrlSetSamplingMode(PSP_CTRL_MODE_ANALOG);
    sceDisplaySetMode(0, 480, 272);
}

uint32_t pse_platform_poll(void)
{
    SceCtrlData pad;
    uint32_t m = 0;
    sceCtrlReadBufferPositive(&pad, 1);
    if (pad.Buttons & PSP_CTRL_UP)       m |= PSE_BTN_UP;
    if (pad.Buttons & PSP_CTRL_DOWN)     m |= PSE_BTN_DOWN;
    if (pad.Buttons & PSP_CTRL_LEFT)     m |= PSE_BTN_LEFT;
    if (pad.Buttons & PSP_CTRL_RIGHT)    m |= PSE_BTN_RIGHT;
    if (pad.Buttons & PSP_CTRL_CROSS)    m |= PSE_BTN_CROSS;
    if (pad.Buttons & PSP_CTRL_CIRCLE)   m |= PSE_BTN_CIRCLE;
    if (pad.Buttons & PSP_CTRL_START)    m |= PSE_BTN_START;
    if (pad.Buttons & PSP_CTRL_SELECT)   m |= PSE_BTN_SELECT;
    return m;
}

int pse_platform_running(void) { return 1; }

void pse_platform_present(const uint32_t *argb, int width, int height)
{
    /* ARGB 0xAARRGGBB -> ABGR 8888 (ordem da VRAM do PSP) */
    uint32_t *dst = (uint32_t *)g_back;
    for (int y = 0; y < height && y < 272; y++) {
        const uint32_t *src = argb + y * width;
        uint32_t *row = dst + y * VRAM_STRIDE;
        for (int x = 0; x < width && x < 480; x++) {
            uint32_t c = src[x];
            row[x] = (c & 0xFF00FF00u) | ((c >> 16) & 0xFFu) | ((c & 0xFFu) << 16);
        }
    }
    sceDisplayWaitVblankStart();
    sceDisplaySetFrameBuf(g_back, VRAM_STRIDE, PSP_DISPLAY_PIXEL_FORMAT_8888, PSP_DISPLAY_SETBUF_IMMEDIATE);
    void *tmp = g_back; g_back = g_front; g_front = tmp;
}

void pse_platform_shutdown(void) {}

/* Sem console na tela: o log de scripts é descartado no PSP por enquanto. */
void pse_platform_log(const char *text) { (void)text; }

int main(int argc, char **argv)
{
    (void)argc; (void)argv;
    pseng_run(pseng_main_scene(), -1);
    sceKernelExitGame();
    return 0;
}
