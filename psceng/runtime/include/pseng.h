/*
 * PsEng runtime — API pública.
 *
 * O mesmo núcleo (cena, transformações, rasterizador por software, z-buffer)
 * roda em três plataformas, escolhidas em tempo de build:
 *   - host  (PC, para testes e prévia offline; grava PPM)
 *   - psp   (PSPSDK; framebuffer 8888 da VRAM, 480x272)
 *   - ps2   (PS2SDK + gsKit; framebuffer 32 bits em textura, 640x448)
 */
#ifndef PSENG_H
#define PSENG_H

#include <stdint.h>

/* Tipos de nó */
enum {
    PS_T_NODE     = 0,  /* contêiner (Node / Node3D / Node2D sem visual) */
    PS_T_RECT2D   = 1,  /* retângulo colorido 2D (overlay)               */
    PS_T_CAMERA2D = 2,  /* offset da visão 2D                            */
    PS_T_MESH3D   = 3,  /* malha 3D (cubo / plano), sombreada            */
    PS_T_CAMERA3D = 4   /* câmera perspectiva 3D                         */
};

/* Formas de malha 3D */
enum { PS_SHAPE_CUBE = 0, PS_SHAPE_PLANE = 1 };

/* Botões de entrada (máscara) */
enum {
    PSE_BTN_UP     = 1 << 0,
    PSE_BTN_DOWN   = 1 << 1,
    PSE_BTN_LEFT   = 1 << 2,
    PSE_BTN_RIGHT  = 1 << 3,
    PSE_BTN_CROSS  = 1 << 4,
    PSE_BTN_CIRCLE = 1 << 5,
    PSE_BTN_START  = 1 << 6,
    PSE_BTN_SELECT = 1 << 7
};

/* Definição de um nó (somente leitura; gerado pelo exportador). */
typedef struct PsNodeDef {
    const char *name;
    uint8_t     type;         /* PS_T_* */
    uint8_t     shape;        /* PS_SHAPE_* (malhas 3D) */
    uint8_t     controllable; /* 1 = move com o direcional */
    int16_t     parent;       /* índice do pai, -1 = raiz; pai vem antes do filho */
    float       pos[3];
    float       rot[3];       /* graus, ordem Rz * Ry * Rx */
    float       scale[3];
    float       size[2];      /* largura/altura em pixels (RECT2D) */
    uint32_t    color;        /* 0xAARRGGBB */
    float       fov;          /* graus (CAMERA3D) */
} PsNodeDef;

typedef struct PsSceneDef {
    const char       *name;
    int               width;
    int               height;
    int               node_count;
    const PsNodeDef  *nodes;
    uint32_t          clear_color; /* 0xAARRGGBB */
} PsSceneDef;

/* Cena principal, gerada em game_data.c pelo exportador. */
const PsSceneDef *pseng_main_scene(void);

/* Executa o loop principal. max_frames < 0 = indefinidamente. */
void pseng_run(const PsSceneDef *scene, int max_frames);

/* Interface de plataforma (implementada em platform/pse_*.c) */
void     pse_platform_init(int width, int height);
uint32_t pse_platform_poll(void);                 /* máscara PSE_BTN_* */
int      pse_platform_running(void);
void     pse_platform_present(const uint32_t *argb, int width, int height);
void     pse_platform_shutdown(void);

#endif
