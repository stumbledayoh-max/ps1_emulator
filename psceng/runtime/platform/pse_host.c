/*
 * PsEng — plataforma HOST (PC). Usada para testes e prévia offline.
 * Entrada: script fixo (anda para a direita e depois para baixo).
 * Saída: frames PPM em $PSENG_OUT (padrão "frames"), a cada $PSENG_CAPTURE frames.
 */
#include "pseng.h"
#include <stdio.h>
#include <stdlib.h>

static int g_frame;
static int g_w, g_h;
static int g_capture = 60;
static const char *g_out = "frames";

void pse_platform_init(int width, int height)
{
    g_w = width; g_h = height; g_frame = 0;
    if (getenv("PSENG_CAPTURE")) g_capture = atoi(getenv("PSENG_CAPTURE"));
    if (getenv("PSENG_OUT"))     g_out = getenv("PSENG_OUT");
    if (g_capture <= 0) g_capture = 60;
}

uint32_t pse_platform_poll(void)
{
    /* 0..89: direita; 90..149: baixo; depois parado */
    if (g_frame < 90)  return PSE_BTN_RIGHT;
    if (g_frame < 150) return PSE_BTN_DOWN;
    return 0;
}

int pse_platform_running(void) { return 1; }

void pse_platform_present(const uint32_t *argb, int width, int height)
{
    if (g_frame % g_capture == 0) {
        char path[512];
        snprintf(path, sizeof path, "%s/frame_%04d.ppm", g_out, g_frame);
        FILE *f = fopen(path, "wb");
        if (f) {
            fprintf(f, "P6\n%d %d\n255\n", width, height);
            for (int i = 0; i < width * height; i++) {
                uint32_t c = argb[i];
                unsigned char rgb[3] = { (unsigned char)(c >> 16), (unsigned char)(c >> 8), (unsigned char)c };
                fwrite(rgb, 1, 3, f);
            }
            fclose(f);
            printf("frame %d -> %s\n", g_frame, path);
        }
    }
    g_frame++;
}

void pse_platform_shutdown(void) {}

int main(int argc, char **argv)
{
    int frames = argc > 1 ? atoi(argv[1]) : 180;
    pseng_run(pseng_main_scene(), frames);
    return 0;
}
