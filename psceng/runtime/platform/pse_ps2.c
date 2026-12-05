/*
 * PsEng — plataforma PS2 (PS2SDK + gsKit).
 * Renderiza em RAM (640x448, 32 bits) e envia ao GS como textura por quadro,
 * desenhando um sprite de tela cheia. Entrada via libpad (porta 0, slot 0).
 *
 * AVISO: escrito contra a API pública de gsKit/libpad do PS2SDK; ainda não
 * compilado no sandbox (o SDK não está instalado). Validar com `make`.
 */
#include <kernel.h>
#include <sifrpc.h>
#include <loadfile.h>
#include <stdio.h>
#include <malloc.h>
#include <libpad.h>
#include <gsKit.h>
#include <dmaKit.h>
#include "pseng.h"

#define PS2_W 640
#define PS2_H 448

static GSGLOBAL *gs;
static GSTEXTURE tex;
static char pad_buf[256] __attribute__((aligned(64)));
static int g_w = PS2_W, g_h = PS2_H;
/* Buffer ABGR (ordem do GS CT32); convertido a partir do ARGB do núcleo. */
static uint32_t *g_abgr;

static void load_modules(void)
{
    SifInitRpc(0);
    SifLoadModule("rom0:SIO2MAN", 0, NULL);
    SifLoadModule("rom0:PADMAN", 0, NULL);
}

void pse_platform_init(int width, int height)
{
    g_w = width; g_h = height;
    load_modules();
    padInit(0);
    padPortOpen(0, 0, pad_buf);

    gs = gsKit_init_global();
    dmaKit_init(D_CTRL_RELE_OFF, D_CTRL_MFD_OFF, D_CTRL_STS_UNSPEC,
                D_CTRL_STD_OFF, D_CTRL_RCYC_8, 1 << DMA_CHANNEL_GIF);
    dmaKit_chan_init(DMA_CHANNEL_GIF);
    gsKit_init_screen(gs);
    gsKit_mode_switch(gs, GS_ONESHOT);

    g_abgr = memalign(64, sizeof(uint32_t) * g_w * g_h);
    tex.Width  = g_w;
    tex.Height = g_h;
    tex.PSM    = GS_PSM_CT32;
    tex.Filter = GS_FILTER_NEAREST;
    tex.Mem    = NULL;
    tex.Clut   = NULL;
}

uint32_t pse_platform_poll(void)
{
    struct padButtonStatus btn;
    uint32_t raw;
    uint32_t m = 0;
    /* padRead devolve != 0 quando OK; btns vem ativo em nível baixo (0 = pressionado). */
    if (padRead(0, 0, &btn) == 0) return 0;
    raw = (uint32_t)(0xFFFFu ^ btn.btns);
    if (raw & PAD_UP)     m |= PSE_BTN_UP;
    if (raw & PAD_DOWN)   m |= PSE_BTN_DOWN;
    if (raw & PAD_LEFT)   m |= PSE_BTN_LEFT;
    if (raw & PAD_RIGHT)  m |= PSE_BTN_RIGHT;
    if (raw & PAD_CROSS)  m |= PSE_BTN_CROSS;
    if (raw & PAD_CIRCLE) m |= PSE_BTN_CIRCLE;
    if (raw & PAD_START)  m |= PSE_BTN_START;
    if (raw & PAD_SELECT) m |= PSE_BTN_SELECT;
    return m;
}

int pse_platform_running(void) { return 1; }

void pse_platform_present(const uint32_t *argb, int width, int height)
{
    int n = width * height;
    for (int i = 0; i < n; i++) {
        uint32_t c = argb[i];
        g_abgr[i] = (c & 0xFF00FF00u) | ((c >> 16) & 0xFFu) | ((c & 0xFFu) << 16);
    }
    /* TODO(hardware): hoje a textura é realocada na VRAM a cada quadro. Trocar
     * por envio de pixels sobre a mesma alocação (gsKit_texture_send) antes de
     * usar em jogos longos, para não esgotar a VRAM de 4 MB. */
    tex.Mem = (u32 *)g_abgr;   /* GSTEXTURE.Mem é u32*; mesma largura de 32 bits */
    tex.Width = width;
    tex.Height = height;
    gsKit_texture_upload(gs, &tex);
    gsKit_clear(gs, GS_SETREG_RGBAQ(0x00, 0x00, 0x00, 0x80, 0x00));
    gsKit_prim_sprite_texture(gs, &tex,
                              0.0f, 0.0f, 0.0f, 0.0f,
                              (float)gs->Width, (float)gs->Height, (float)width, (float)height,
                              1, GS_SETREG_RGBAQ(0x80, 0x80, 0x80, 0x80, 0x00));
    gsKit_queue_exec(gs);
    gsKit_sync_flip(gs);
}

void pse_platform_shutdown(void) {}

/* Sem console na tela: o log de scripts é descartado no PS2 por enquanto. */
void pse_platform_log(const char *text) { (void)text; }

int main(int argc, char **argv)
{
    (void)argc; (void)argv;
    pseng_run(pseng_main_scene(), -1);
    return 0;
}
