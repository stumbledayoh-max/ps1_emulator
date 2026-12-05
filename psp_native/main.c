/*
 * ============================================================================
 * PLAYSTATION 5 ORIGINAL SYSTEM UI FOR SONY PSP (Pure Native MIPS C / PSPSDK)
 * ============================================================================
 * Hardware-accelerated 60 FPS Sony PSP GU + intraFont + libpng + pspaudiolib
 * 100% User-Mode Official PSPSDK Executable (Zero CFW kernel PRX dependencies!)
 * Works cleanly as both UMD ISO (PPSSPP Android/PC/iOS/PSP) and EBOOT.PBP!
 *
 * Out-of-the-box Original PS5 System Interface (NO games installed):
 *  - Boot Screen: Official PlayStation Family Mark inside concentric circle +
 *    floating golden-amber particles ("Pressione o botao PS no seu controle.")
 *  - User Login Screen ("Bem-vindo de volta ao PlayStation")
 *  - Clean Games Tab (System items only: PlayStation Store, Boas-vindas,
 *    PlayStation Plus, Remote Play, Galeria de Midia, Biblioteca de Jogos: 0)
 *  - Clean Media Tab (TV e Video, Musica, Galeria de Midia, Todos os Apps)
 *  - Official PS5 Control Center Dock (SELECT / START) with Rest Mode
 *  - Full PS5 System Settings Menu (Triangle or Top-Right Gear Icon)
 * ============================================================================
 */

#include <pspkernel.h>
#include <pspdisplay.h>
#include <pspgu.h>
#include <pspgum.h>
#include <pspctrl.h>
#include <psppower.h>
#include <psprtc.h>
#include <pspaudiolib.h>
#include <pspaudio.h>

#include <intraFont.h>
#include <png.h>
#include "embedded_assets.h"

#include <malloc.h>
#include <math.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

PSP_MODULE_INFO("PS5_System_UI", PSP_MODULE_USER, 1, 1);
PSP_MAIN_THREAD_ATTR(PSP_THREAD_ATTR_USER | PSP_THREAD_ATTR_VFPU);
PSP_HEAP_SIZE_KB(12288);

#define SCR_W 480
#define SCR_H 272
#define BUF_W 512

#define RGBA(r, g, b, a) ((((uint32_t)(a) & 0xFF) << 24) | (((uint32_t)(b) & 0xFF) << 16) | (((uint32_t)(g) & 0xFF) << 8) | ((uint32_t)(r) & 0xFF))

#define C_WHITE       RGBA(255, 255, 255, 255)
#define C_OFFWHITE    RGBA(228, 234, 246, 255)
#define C_MUTED       RGBA(152, 164, 186, 255)
#define C_DIM         RGBA(96,  108, 130, 255)
#define C_BLACK       RGBA(6,   8,   15,  255)
#define C_PS_BLUE     RGBA(0,   112, 209, 255)
#define C_PS_GLOW     RGBA(82,  178, 255, 255)
#define C_GOLD        RGBA(250, 204, 21,  255)
#define C_GREEN       RGBA(46,  213, 115, 255)
#define C_RED         RGBA(235, 55,  75,  255)

#define C_GLASS_DARK  RGBA(12,  16,  28,  222)
#define C_GLASS_CARD  RGBA(22,  28,  44,  208)
#define C_GLASS_SEL   RGBA(255, 255, 255, 242)
#define C_GLASS_PILL  RGBA(28,  34,  52,  198)
#define C_BAR_BG      RGBA(55,  65,  85,  185)
#define C_SHADOW      RGBA(0,   0,   0,   175)
#define C_OVERLAY     RGBA(4,   6,   14,  205)

static volatile int g_running = 1;
static unsigned int __attribute__((aligned(16))) g_displayList[262144];
static char g_baseDir[256] = "";

/* =========================================================================
 * EXIT CALLBACKS
 * ========================================================================= */
static int exit_callback(int arg1, int arg2, void *common) {
    g_running = 0;
    return 0;
}

static int callback_thread(SceSize args, void *argp) {
    int cbid = sceKernelCreateCallback("Exit Callback", exit_callback, NULL);
    sceKernelRegisterExitCallback(cbid);
    sceKernelSleepThreadCB();
    return 0;
}

static void setup_callbacks(void) {
    int thid = sceKernelCreateThread("update_thread", callback_thread, 0x11, 0xFA0, PSP_THREAD_ATTR_USER, 0);
    if (thid >= 0) {
        sceKernelStartThread(thid, 0, 0);
    }
}

/* =========================================================================
 * PATH RESOLUTION (WORKS ON BOTH UMD ISO disc0:/ AND EBOOT.PBP ms0:/)
 * ========================================================================= */
static int file_exists(const char *path) {
    SceIoStat st;
    return (sceIoGetstat(path, &st) >= 0);
}

static void detect_base_dir(const char *argv0) {
    const char *candidates[6];
    int n = 0;
    static char argvDir[256];

    if (argv0 && argv0[0]) {
        strncpy(argvDir, argv0, sizeof(argvDir) - 1);
        argvDir[sizeof(argvDir) - 1] = '\0';
        char *slash = strrchr(argvDir, '/');
        if (slash) {
            *(slash + 1) = '\0';
            candidates[n++] = argvDir;
        }
    }
    candidates[n++] = "disc0:/PSP_GAME/USRDIR/";
    candidates[n++] = "disc0:/PSP_GAME/SYSDIR/";
    candidates[n++] = "./";
    candidates[n++] = "";

    for (int i = 0; i < n; i++) {
        char testPath[300];
        snprintf(testPath, sizeof(testPath), "%sassets/ps_boot_btn.png", candidates[i]);
        if (file_exists(testPath)) {
            strncpy(g_baseDir, candidates[i], sizeof(g_baseDir) - 1);
            return;
        }
    }
    g_baseDir[0] = '\0';
}

static void make_path(char *out, size_t outSize, const char *rel) {
    snprintf(out, outSize, "%s%s", g_baseDir, rel);
}

/* =========================================================================
 * TEXTURE LOADING (LIBPNG -> POWER-OF-2 32-BIT ABGR FOR PSP GU)
 * ========================================================================= */
typedef struct {
    int w, h;
    int texW, texH;
    uint32_t *data;
} Texture;

static int next_pow2(int v) {
    int p = 16;
    while (p < v) p <<= 1;
    return p;
}

static const EmbeddedFile *find_embedded_file(const char *relPath) {
    for (int i = 0; i < EMBEDDED_FILE_COUNT; i++) {
        if (strcmp(g_embeddedFiles[i].name, relPath) == 0) {
            return &g_embeddedFiles[i];
        }
    }
    return NULL;
}

typedef struct {
    const unsigned char *data;
    size_t size;
    size_t offset;
} MemPngReader;

static void mem_png_read_cb(png_structp png_ptr, png_bytep outBytes, png_size_t byteCountToRead) {
    MemPngReader *r = (MemPngReader *)png_get_io_ptr(png_ptr);
    if (!r || r->offset + byteCountToRead > r->size) {
        png_error(png_ptr, "EOF");
        return;
    }
    memcpy(outBytes, r->data + r->offset, byteCountToRead);
    r->offset += byteCountToRead;
}

static Texture *load_png_texture(const char *relPath) {
    const EmbeddedFile * volatile emb = find_embedded_file(relPath);
    FILE * volatile fp = NULL;
    MemPngReader memReader = { NULL, 0, 0 };

    if (emb) {
        memReader.data = emb->data;
        memReader.size = emb->size;
        memReader.offset = 0;
    } else {
        char fullPath[300];
        make_path(fullPath, sizeof(fullPath), relPath);
        fp = fopen(fullPath, "rb");
        if (!fp) return NULL;
    }

    png_structp png_ptr = png_create_read_struct(PNG_LIBPNG_VER_STRING, NULL, NULL, NULL);
    if (!png_ptr) {
        if (fp) fclose(fp);
        return NULL;
    }

    png_infop info_ptr = png_create_info_struct(png_ptr);
    if (!info_ptr) {
        png_destroy_read_struct(&png_ptr, NULL, NULL);
        if (fp) fclose(fp);
        return NULL;
    }

    if (setjmp(png_jmpbuf(png_ptr))) {
        png_destroy_read_struct(&png_ptr, &info_ptr, NULL);
        if (fp) fclose(fp);
        return NULL;
    }

    if (emb) {
        png_set_read_fn(png_ptr, &memReader, mem_png_read_cb);
    } else {
        png_init_io(png_ptr, fp);
    }
    png_read_info(png_ptr, info_ptr);

    png_uint_32 width = 0, height = 0;
    int bit_depth = 0, color_type = 0;
    png_get_IHDR(png_ptr, info_ptr, &width, &height, &bit_depth, &color_type, NULL, NULL, NULL);

    if (bit_depth == 16) png_set_strip_16(png_ptr);
    if (color_type == PNG_COLOR_TYPE_PALETTE) png_set_palette_to_rgb(png_ptr);
    if (color_type == PNG_COLOR_TYPE_GRAY && bit_depth < 8) png_set_expand_gray_1_2_4_to_8(png_ptr);
    if (png_get_valid(png_ptr, info_ptr, PNG_INFO_tRNS)) png_set_tRNS_to_alpha(png_ptr);
    if (color_type == PNG_COLOR_TYPE_RGB || color_type == PNG_COLOR_TYPE_GRAY || color_type == PNG_COLOR_TYPE_PALETTE) {
        png_set_filler(png_ptr, 0xFF, PNG_FILLER_AFTER);
    }
    if (color_type == PNG_COLOR_TYPE_GRAY || color_type == PNG_COLOR_TYPE_GRAY_ALPHA) {
        png_set_gray_to_rgb(png_ptr);
    }

    png_read_update_info(png_ptr, info_ptr);

    int tw = next_pow2((int)width);
    int th = next_pow2((int)height);

    uint32_t *pixels = (uint32_t *)memalign(16, (size_t)tw * (size_t)th * sizeof(uint32_t));
    if (!pixels) {
        png_destroy_read_struct(&png_ptr, &info_ptr, NULL);
        if (fp) fclose(fp);
        return NULL;
    }
    memset(pixels, 0, (size_t)tw * (size_t)th * sizeof(uint32_t));

    png_bytep *row_pointers = (png_bytep *)malloc(sizeof(png_bytep) * height);
    if (!row_pointers) {
        free(pixels);
        png_destroy_read_struct(&png_ptr, &info_ptr, NULL);
        if (fp) fclose(fp);
        return NULL;
    }

    for (png_uint_32 y = 0; y < height; y++) {
        row_pointers[y] = (png_bytep)(pixels + y * tw);
    }

    png_read_image(png_ptr, row_pointers);
    png_read_end(png_ptr, NULL);
    free(row_pointers);
    png_destroy_read_struct(&png_ptr, &info_ptr, NULL);
    if (fp) fclose(fp);

    sceKernelDcacheWritebackRange(pixels, (size_t)tw * (size_t)th * sizeof(uint32_t));

    Texture *tex = (Texture *)malloc(sizeof(Texture));
    if (!tex) {
        free(pixels);
        return NULL;
    }
    tex->w = (int)width;
    tex->h = (int)height;
    tex->texW = tw;
    tex->texH = th;
    tex->data = pixels;
    return tex;
}

/* =========================================================================
 * HARDWARE GU 2D PRIMITIVES & SPRITE RENDERING
 * ========================================================================= */
typedef struct {
    uint32_t color;
    int16_t x, y, z;
} ColorVertex;

typedef struct {
    float u, v;
    uint32_t color;
    float x, y, z;
} TexVertex;

static void draw_rect_fill(int x, int y, int w, int h, uint32_t col) {
    if (w <= 0 || h <= 0) return;
    ColorVertex *v = (ColorVertex *)sceGuGetMemory(2 * sizeof(ColorVertex));
    v[0].color = col; v[0].x = (int16_t)x;     v[0].y = (int16_t)y;     v[0].z = 0;
    v[1].color = col; v[1].x = (int16_t)(x+w); v[1].y = (int16_t)(y+h); v[1].z = 0;

    sceGuDisable(GU_TEXTURE_2D);
    sceGuDrawArray(GU_SPRITES, GU_COLOR_8888 | GU_VERTEX_16BIT | GU_TRANSFORM_2D, 2, 0, v);
    sceGuEnable(GU_TEXTURE_2D);
}

static void draw_line_2d(int x0, int y0, int x1, int y1, uint32_t col) {
    ColorVertex *v = (ColorVertex *)sceGuGetMemory(2 * sizeof(ColorVertex));
    v[0].color = col; v[0].x = (int16_t)x0; v[0].y = (int16_t)y0; v[0].z = 0;
    v[1].color = col; v[1].x = (int16_t)x1; v[1].y = (int16_t)y1; v[1].z = 0;

    sceGuDisable(GU_TEXTURE_2D);
    sceGuDrawArray(GU_LINES, GU_COLOR_8888 | GU_VERTEX_16BIT | GU_TRANSFORM_2D, 2, 0, v);
    sceGuEnable(GU_TEXTURE_2D);
}

static void draw_rect_outline(int x, int y, int w, int h, uint32_t col) {
    draw_rect_fill(x, y, w, 1, col);
    draw_rect_fill(x, y + h - 1, w, 1, col);
    draw_rect_fill(x, y, 1, h, col);
    draw_rect_fill(x + w - 1, y, 1, h, col);
}

static void draw_box(int x, int y, int w, int h, uint32_t fillCol, uint32_t borderCol, int hasBorder) {
    draw_rect_fill(x, y, w, h, fillCol);
    if (hasBorder) {
        draw_rect_outline(x, y, w, h, borderCol);
    }
}

static void draw_pill(int x, int y, int w, int h, uint32_t fillCol, uint32_t borderCol, int hasBorder) {
    draw_rect_fill(x + 2, y, w - 4, h, fillCol);
    draw_rect_fill(x, y + 2, 2, h - 4, fillCol);
    draw_rect_fill(x + w - 2, y + 2, 2, h - 4, fillCol);
    if (hasBorder) {
        draw_rect_fill(x + 2, y, w - 4, 1, borderCol);
        draw_rect_fill(x + 2, y + h - 1, w - 4, 1, borderCol);
        draw_rect_fill(x, y + 2, 1, h - 4, borderCol);
        draw_rect_fill(x + w - 1, y + 2, 1, h - 4, borderCol);
    }
}

static void draw_circle_outline(float cx, float cy, float r, uint32_t col, int segs) {
    if (segs < 8) segs = 8;
    ColorVertex *v = (ColorVertex *)sceGuGetMemory((segs + 1) * sizeof(ColorVertex));
    for (int i = 0; i <= segs; i++) {
        float a = ((float)i / (float)segs) * 6.2831853f;
        v[i].color = col;
        v[i].x = (int16_t)(cx + cosf(a) * r + 0.5f);
        v[i].y = (int16_t)(cy + sinf(a) * r + 0.5f);
        v[i].z = 0;
    }
    sceGuDisable(GU_TEXTURE_2D);
    sceGuDrawArray(GU_LINE_STRIP, GU_COLOR_8888 | GU_VERTEX_16BIT | GU_TRANSFORM_2D, segs + 1, 0, v);
    sceGuEnable(GU_TEXTURE_2D);
}

static void draw_circle_fill(float cx, float cy, float r, uint32_t col, int segs) {
    if (segs < 8) segs = 8;
    ColorVertex *v = (ColorVertex *)sceGuGetMemory((segs + 2) * sizeof(ColorVertex));
    v[0].color = col;
    v[0].x = (int16_t)(cx + 0.5f);
    v[0].y = (int16_t)(cy + 0.5f);
    v[0].z = 0;
    for (int i = 0; i <= segs; i++) {
        float a = ((float)i / (float)segs) * 6.2831853f;
        v[i + 1].color = col;
        v[i + 1].x = (int16_t)(cx + cosf(a) * r + 0.5f);
        v[i + 1].y = (int16_t)(cy + sinf(a) * r + 0.5f);
        v[i + 1].z = 0;
    }
    sceGuDisable(GU_TEXTURE_2D);
    sceGuDrawArray(GU_TRIANGLE_FAN, GU_COLOR_8888 | GU_VERTEX_16BIT | GU_TRANSFORM_2D, segs + 2, 0, v);
    sceGuEnable(GU_TEXTURE_2D);
}

static void blit_texture(const Texture *tex, float x, float y, uint32_t tint) {
    if (!tex || !tex->data) return;

    sceGuEnable(GU_TEXTURE_2D);
    sceGuTexMode(GU_PSM_8888, 0, 0, 0);
    sceGuTexImage(0, tex->texW, tex->texH, tex->texW, tex->data);
    sceGuTexFunc(GU_TFX_MODULATE, GU_TCC_RGBA);
    sceGuTexFilter(GU_LINEAR, GU_LINEAR);

    /* Slice into 64px wide strips for optimal PSP GE texture cache performance */
    int curX = 0;
    while (curX < tex->w) {
        int sliceW = tex->w - curX;
        if (sliceW > 64) sliceW = 64;

        TexVertex *v = (TexVertex *)sceGuGetMemory(2 * sizeof(TexVertex));
        v[0].u = (float)curX;            v[0].v = 0.0f;
        v[0].color = tint;
        v[0].x = x + (float)curX;        v[0].y = y;               v[0].z = 0.0f;

        v[1].u = (float)(curX + sliceW); v[1].v = (float)tex->h;
        v[1].color = tint;
        v[1].x = x + (float)(curX + sliceW); v[1].y = y + (float)tex->h; v[1].z = 0.0f;

        sceGuDrawArray(GU_SPRITES, GU_TEXTURE_32BITF | GU_COLOR_8888 | GU_VERTEX_32BITF | GU_TRANSFORM_2D, 2, 0, v);
        curX += sliceW;
    }
}

/* =========================================================================
 * FONT RENDERING (INTRAFONT PGF + BUILT-IN BITMAP FALLBACK)
 * ========================================================================= */
static intraFont *g_font = NULL;

static void init_fonts(void) {
    intraFontInit();
    const EmbeddedFile *embPgf = find_embedded_file("oneFont.pgf");
    if (embPgf) {
        g_font = intraFontLoadMem("oneFont.pgf", embPgf->data, embPgf->size, INTRAFONT_STRING_UTF8 | INTRAFONT_CACHE_LARGE);
    }
    if (!g_font) {
        char localPgf[300];
        make_path(localPgf, sizeof(localPgf), "oneFont.pgf");
        g_font = intraFontLoad(localPgf, INTRAFONT_STRING_UTF8 | INTRAFONT_CACHE_LARGE);
    }
    if (!g_font) {
        g_font = intraFontLoad("flash0:/font/ltn0.pgf", INTRAFONT_STRING_UTF8 | INTRAFONT_CACHE_LARGE);
    }
    if (!g_font) {
        g_font = intraFontLoad("flash0:/font/jpn0.pgf", INTRAFONT_STRING_UTF8 | INTRAFONT_CACHE_LARGE);
    }
}

static float text_width(const char *str, float scale) {
    if (!str || !str[0]) return 0.0f;
    if (g_font) {
        intraFontSetStyle(g_font, scale * 1.08f, C_WHITE, 0, 0.0f, INTRAFONT_ALIGN_LEFT);
        return intraFontMeasureText(g_font, str);
    }
    return (float)strlen(str) * 7.0f * scale;
}

static void print_txt(int x, int y, const char *str, float scale, uint32_t col, int shadow) {
    if (!str || !str[0] || !g_font) return;
    float sz = scale * 1.08f;
    float baselineY = (float)y + 16.0f * sz;
    uint32_t shCol = shadow ? RGBA(0, 0, 0, 175) : 0;
    intraFontSetStyle(g_font, sz, col, shCol, 0.0f, INTRAFONT_ALIGN_LEFT);
    intraFontPrint(g_font, (float)x, baselineY, str);
}

static void print_center(int cx, int y, const char *str, float scale, uint32_t col) {
    if (!str || !str[0] || !g_font) return;
    float sz = scale * 1.08f;
    float baselineY = (float)y + 16.0f * sz;
    intraFontSetStyle(g_font, sz, col, RGBA(0, 0, 0, 175), 0.0f, INTRAFONT_ALIGN_CENTER);
    intraFontPrint(g_font, (float)cx, baselineY, str);
}

/* =========================================================================
 * WAV PCM AUDIO MIXER (PSPAUDIOLIB, 22050Hz -> 44100Hz STEREO UPSAMPLE)
 * ========================================================================= */
typedef struct {
    int16_t *samples;
    uint32_t count; /* at 22050 Hz mono */
} WavClip;

static WavClip g_sfxNav     = { NULL, 0 };
static WavClip g_sfxConfirm = { NULL, 0 };
static WavClip g_sfxBack    = { NULL, 0 };
static WavClip g_sfxBoot    = { NULL, 0 };

static volatile const int16_t *g_playPtr = NULL;
static volatile uint32_t g_playLen = 0;
static volatile uint32_t g_playPos = 0;
static int g_soundEnabled = 1;
static int g_uiVolume = 85;

static void load_wav_clip(WavClip *clip, const char *relPath) {
    const EmbeddedFile *emb = find_embedded_file(relPath);
    if (emb && emb->size > 44) {
        uint32_t pcmBytes = (uint32_t)(emb->size - 44);
        int16_t *buf = (int16_t *)malloc(pcmBytes);
        if (!buf) return;
        memcpy(buf, emb->data + 44, pcmBytes);
        clip->samples = buf;
        clip->count = pcmBytes / sizeof(int16_t);
        return;
    }

    char fullPath[300];
    make_path(fullPath, sizeof(fullPath), relPath);
    FILE *fp = fopen(fullPath, "rb");
    if (!fp) return;

    fseek(fp, 0, SEEK_END);
    long sz = ftell(fp);
    if (sz <= 44) {
        fclose(fp);
        return;
    }
    fseek(fp, 44, SEEK_SET);
    uint32_t pcmBytes = (uint32_t)(sz - 44);
    int16_t *buf = (int16_t *)malloc(pcmBytes);
    if (!buf) {
        fclose(fp);
        return;
    }
    size_t got = fread(buf, 1, pcmBytes, fp);
    fclose(fp);
    clip->samples = buf;
    clip->count = (uint32_t)(got / sizeof(int16_t));
}

static void audio_mixer_cb(void *buf, unsigned int reqn, void *pdata) {
    int16_t *out = (int16_t *)buf;
    const int16_t *src = (const int16_t *)g_playPtr;
    uint32_t len = g_playLen;
    uint32_t pos = g_playPos;
    int vol = g_soundEnabled ? g_uiVolume : 0;

    for (unsigned int i = 0; i < reqn; i++) {
        int16_t sample = 0;
        if (src && (pos >> 1) < len && vol > 0) {
            int32_t raw = src[pos >> 1];
            sample = (int16_t)((raw * vol) / 100);
            pos++;
        }
        out[i * 2 + 0] = sample;
        out[i * 2 + 1] = sample;
    }
    if (src && (pos >> 1) >= len) {
        g_playPtr = NULL;
        g_playPos = 0;
        g_playLen = 0;
    } else {
        g_playPos = pos;
    }
}

static void play_sfx(const WavClip *clip) {
    if (!g_soundEnabled || !clip || !clip->samples || clip->count == 0) return;
    g_playPtr = NULL;
    g_playPos = 0;
    g_playLen = clip->count;
    g_playPtr = clip->samples;
}

/* =========================================================================
 * PS5 SYSTEM UI DATA STRUCTURES (PURE STOCK SYSTEM, ZERO GAMES!)
 * ========================================================================= */
typedef struct {
    const char *id;
    const char *title;
    const char *kicker;
    const char *logoMain;
    const char *tagline;
    const char *cta;
    int bgId;
    int iconId;
    int modalType;
    const char *cardTag;
    const char *cardTitle;
    const char *cardSub;
} SysItem;

enum {
    BG_BOOT = 0,
    BG_HOME,
    BG_STORE,
    BG_PLUS,
    BG_MEDIA,
    BG_COUNT
};

enum {
    ICON_STORE = 0,
    ICON_EXPLORE,
    ICON_PLUS,
    ICON_REMOTE,
    ICON_GALLERY,
    ICON_LIBRARY,
    ICON_TV,
    ICON_MUSIC,
    ICON_APPS,
    ICON_COUNT
};

enum {
    MODAL_NONE = 0,
    MODAL_STORE,
    MODAL_EXPLORE,
    MODAL_PLUS,
    MODAL_REMOTE,
    MODAL_GALLERY,
    MODAL_LIBRARY,
    MODAL_MEDIA_INFO,
    MODAL_SEARCH,
    MODAL_OPTIONS
};

enum {
    STATE_BOOT = 0,
    STATE_LOGIN,
    STATE_HOME,
    STATE_SETTINGS,
    STATE_MODAL,
    STATE_REST
};

enum {
    ZONE_TOPBAR = 0,
    ZONE_CAROUSEL,
    ZONE_ACTION,
    ZONE_CARDS
};

static Texture *g_bgTex[BG_COUNT];
static Texture *g_iconLg[ICON_COUNT];
static Texture *g_iconSm[ICON_COUNT];
static Texture *g_texBootBtn = NULL;
static Texture *g_texAvatar  = NULL;

static const SysItem g_homeItems[] = {
    {
        "store", "PlayStation Store", "PLAYSTATION NETWORK", "PlayStation Store",
        "Descubra novidades, complementos e recursos para o seu console PS5.", "Abrir",
        BG_STORE, ICON_STORE, MODAL_STORE,
        "DESTAQUE DO SISTEMA", "Novidades da Semana", "Explore o catalogo digital"
    },
    {
        "explore", "Boas-vindas", "PLAYSTATION 5 SYSTEM SOFTWARE", "Boas-vindas ao PS5",
        "Seu hub central com widgets de armazenamento, bateria, amigos e sistema.", "Personalizar",
        BG_HOME, ICON_EXPLORE, MODAL_EXPLORE,
        "ARMAZENAMENTO DO CONSOLE", "667,2 GB Livres", "Nenhum jogo instalado no SSD"
    },
    {
        "plus", "PlayStation Plus", "SERVICOS PLAYSTATION", "PlayStation Plus",
        "Multijogador online, armazenamento em nuvem de 100 GB e beneficios.", "Ver Planos",
        BG_PLUS, ICON_PLUS, MODAL_PLUS,
        "NUVEM PS5", "100,0 GB Disponiveis", "Sincronizacao automatica ativa"
    },
    {
        "remote", "Remote Play", "CONECTIVIDADE DO SISTEMA", "PS Remote Play",
        "Transmita e controle a interface do seu PS5 remotamente na rede local.", "Vincular Dispositivo",
        BG_HOME, ICON_REMOTE, MODAL_REMOTE,
        "USO REMOTO", "Pronto para Parear", "Codigo de 8 digitos disponivel"
    },
    {
        "gallery", "Galeria de Midia", "CAPTURAS DO SISTEMA", "Galeria de Midia",
        "Visualize capturas de tela e videoclipes gravados pelo botao Criar.", "Abrir Galeria",
        BG_MEDIA, ICON_GALLERY, MODAL_GALLERY,
        "CAPTURAS", "0 Capturas Salvas", "Pressione Criar para capturar"
    },
    {
        "library", "Biblioteca de Jogos", "COLECAO DO CONSOLE", "Biblioteca de Jogos",
        "Nenhum jogo instalado no momento. Seus aplicativos do sistema ficam aqui.", "Abrir Biblioteca",
        BG_HOME, ICON_LIBRARY, MODAL_LIBRARY,
        "INSTALADOS NO SSD", "0 Jogos Instalados", "Espaco 100% livre (667,2 GB)"
    }
};
#define HOME_ITEM_COUNT ((int)(sizeof(g_homeItems) / sizeof(g_homeItems[0])))

static const SysItem g_mediaItems[] = {
    {
        "tv", "TV e Video", "CENTRAL DE MIDIA PS5", "TV e Video",
        "Gerencie servicos de transmissao, reprodutor de disco Blu-ray 4K e HDR.", "Configurar",
        BG_MEDIA, ICON_TV, MODAL_MEDIA_INFO,
        "SAIDA DE VIDEO", "HDR10 Automatico", "2160p / 60 Hz Sincronizado"
    },
    {
        "music", "Musica", "AUDIO DO SISTEMA", "Musica do Sistema",
        "Reproduza faixas de unidades USB ou servicos de audio no Control Center.", "Abrir Reprodutor",
        BG_MEDIA, ICON_MUSIC, MODAL_MEDIA_INFO,
        "TEMPEST 3D AUDIO", "Motor 3D Ativo", "Espacializacao para fones"
    },
    {
        "captures", "Galeria de Midia", "BOTAO CRIAR", "Galeria de Midia",
        "Suas fotos e gravacoes do sistema PS5 organizadas por data.", "Abrir",
        BG_MEDIA, ICON_GALLERY, MODAL_GALLERY,
        "FAVORITOS", "Album Vazio", "0 itens na Galeria de Midia"
    },
    {
        "allapps", "Todos os Aplicativos", "BIBLIOTECA DE MIDIA", "Todos os Aplicativos",
        "Veja e gerencie todos os utilitarios de midia do sistema PS5.", "Ver Aplicativos",
        BG_MEDIA, ICON_APPS, MODAL_MEDIA_INFO,
        "APLICATIVOS DE MIDIA", "Sistema Limpo", "Apenas utilitarios nativos PS5"
    }
};
#define MEDIA_ITEM_COUNT ((int)(sizeof(g_mediaItems) / sizeof(g_mediaItems[0])))

typedef struct {
    const char *id;
    const char *code;
    const char *label;
    const char *desc;
} CCItem;

static const CCItem g_ccItems[] = {
    { "home",     "HM", "Inicio",       "Voltar para a tela inicial do sistema PS5" },
    { "switch",   "SW", "Alternador",   "Nenhum jogo aberto em segundo plano" },
    { "notif",    "NT", "Notificacoes", "Software do sistema PS5 atualizado" },
    { "gamebase", "GB", "Game Base",    "Grupos de voz, mensagens e amigos PSN" },
    { "music",    "MU", "Musica",       "Som ambiente original do sistema PS5" },
    { "sound",    "SO", "Som",          "Volume da TV / Fones e Audio 3D Tempest" },
    { "mic",      "MC", "Microfone",    "Microfone do controle DualSense" },
    { "acc",      "DS", "Acessorios",   "Controle Sem Fio DualSense (100%)" },
    { "profile",  "PR", "Perfil",       "Usuario 1 (Online na PlayStation Network)" },
    { "power",    "PW", "Energia",      "Modo de Repouso, Reiniciar ou Desligar" }
};
#define CC_ITEM_COUNT ((int)(sizeof(g_ccItems) / sizeof(g_ccItems[0])))

typedef struct {
    const char *k;
    char v[48];
    int action; /* 0=none, 1=net, 2=cpu, 3=lang, 4=sfx, 5=vol, 6=particles */
} SettingRow;

typedef struct {
    const char *cat;
    const char *sub;
    SettingRow rows[4];
} SettingCat;

static SettingCat g_settings[] = {
    {
        "Rede",
        "Status da conexao, configurar conexao a Internet e teste de rede",
        {
            { "Conexao a Internet", "Ativada", 1 },
            { "Status da PlayStation Network", "Sessao Iniciada", 0 },
            { "Tipo de Conexao", "Wi-Fi 6 (5 GHz)", 0 },
            { "Tipo de NAT", "Tipo 2", 0 }
        }
    },
    {
        "Usuarios e Contas",
        "Conta PSN, perfil, privacidade e opcoes de login",
        {
            { "Usuario Atual", "Usuario 1 (Principal)", 0 },
            { "Login Automatico no PS5", "Desativado", 0 },
            { "Status Online", "Aparecer Online", 0 },
            { "Restricoes da Familia", "Padrao", 0 }
        }
    },
    {
        "Sistema",
        "Software do sistema, idioma, data e hora e economia de energia",
        {
            { "Software do Sistema PS5", "26.02-10.40.00", 0 },
            { "Clock do Processador PSP", "333 MHz (Maximo)", 2 },
            { "Idioma do Sistema", "Portugues (Brasil)", 3 },
            { "HDMI Device Link", "Ativado", 0 }
        }
    },
    {
        "Armazenamento",
        "Armazenamento do console SSD M.2 (0 jogos instalados)",
        {
            { "Capacidade Utilizavel (SSD)", "667,2 GB", 0 },
            { "Jogos e Aplicativos", "0,0 MB (Sem jogos)", 0 },
            { "Galeria de Midia", "0,0 MB", 0 },
            { "Espaco Livre Disponivel", "667,2 GB (100%)", 0 }
        }
    },
    {
        "Som",
        "Saida de audio, volume, microfone e Audio 3D Tempest",
        {
            { "Efeitos Sonoros da Tela Inicial", "Ativado", 4 },
            { "Volume dos Efeitos da Interface", "85%", 5 },
            { "Audio 3D (Tempest Engine)", "Ativado", 0 },
            { "Musica da Tela Inicial", "Ativada", 0 }
        }
    },
    {
        "Tela e Video",
        "Resolucao, VRR, 120 Hz, HDR, cor profunda e particulas",
        {
            { "Resolucao de Saida", "Automatica (Widescreen)", 0 },
            { "HDR (Alcance Dinamico Alto)", "Sempre Ativado", 0 },
            { "Particulas de Luz do PS5", "Ativado", 6 },
            { "Saida de 120 Hz", "Automatica", 0 }
        }
    },
    {
        "Acessorios",
        "Controle Sem Fio DualSense, resposta tatil e gatilhos",
        {
            { "Intensidade da Vibracao", "Forte (Padrao)", 0 },
            { "Intensidade do Efeito de Gatilho", "Forte (Padrao)", 0 },
            { "Brilho dos Indicadores do Controle", "Padrao", 0 },
            { "Desligar Acessorios Apos", "30 Minutos", 0 }
        }
    }
};
#define SETTINGS_CAT_COUNT ((int)(sizeof(g_settings) / sizeof(g_settings[0])))

/* =========================================================================
 * UI STATE & AMBIENT PARTICLES
 * ========================================================================= */
static int g_state = STATE_BOOT;
static int g_activeTab = 0; /* 0 = Jogos, 1 = Midia */
static int g_focusZone = ZONE_CAROUSEL;
static int g_topIdx = 1;    /* 0 = Search, 1 = Settings, 2 = Profile */
static int g_gameIdx = 1;   /* Start on "Boas-vindas" clean PS5 hub */
static int g_mediaIdx = 0;
static int g_actionIdx = 0; /* 0 = Primary CTA, 1 = (...) Options */

static int g_ccOpen = 0;
static int g_ccIdx = 0;
static int g_ccPowerPopup = 0;

static int g_setCatIdx = 2; /* Sistema */
static int g_setRowIdx = 0;
static int g_setInRows = 0;

static int g_modalType = MODAL_NONE;

static int g_particlesOn = 1;
static int g_langPT = 1;
static int g_micMuted = 0;
static int g_netEnabled = 1;
static int g_cpuFast = 1;

static char g_toastMsg[128] = "";
static int g_toastTimer = 0;
static uint32_t g_animTick = 0;
static float g_scrollOffset = 0.0f;

typedef struct {
    float x, y;
    float vx, vy;
    int sz;
    int alpha;
} Particle;

#define NUM_PARTICLES 32
static Particle g_particles[NUM_PARTICLES];

static void init_particles(void) {
    srand(0x50533555);
    for (int i = 0; i < NUM_PARTICLES; i++) {
        g_particles[i].x = (float)(rand() % SCR_W);
        g_particles[i].y = (float)(rand() % SCR_H);
        g_particles[i].vx = (((float)(rand() % 1000) / 1000.0f) - 0.35f) * 0.34f;
        g_particles[i].vy = -0.12f - ((float)(rand() % 1000) / 1000.0f) * 0.30f;
        g_particles[i].sz = 1 + (rand() % 2);
        g_particles[i].alpha = 55 + (rand() % 130);
    }
}

static void update_and_draw_particles(int warmGold) {
    if (!g_particlesOn) return;
    for (int i = 0; i < NUM_PARTICLES; i++) {
        Particle *p = &g_particles[i];
        p->x += p->vx;
        p->y += p->vy;
        if (p->y < -4.0f) {
            p->y = 275.0f;
            p->x = (float)(rand() % SCR_W);
        }
        if (p->x < -4.0f) p->x = 482.0f;
        else if (p->x > 484.0f) p->x = -2.0f;

        uint32_t c = warmGold
            ? RGBA(255, 220, 155, p->alpha)
            : RGBA(225, 232, 248, (p->alpha * 55) / 100);
        draw_rect_fill((int)p->x, (int)p->y, p->sz, p->sz, c);
    }
}

static void show_toast(const char *msg) {
    strncpy(g_toastMsg, msg, sizeof(g_toastMsg) - 1);
    g_toastMsg[sizeof(g_toastMsg) - 1] = '\0';
    g_toastTimer = 150;
}

static void get_clock_str(char *buf, size_t sz) {
    pspTime t;
    if (sceRtcGetCurrentClockLocalTime(&t) >= 0) {
        snprintf(buf, sz, "%02d:%02d", t.hour, t.minutes);
    } else {
        snprintf(buf, sz, "13:26");
    }
}

static int get_battery_pct(void) {
    int p = scePowerGetBatteryLifePercent();
    if (p >= 0 && p <= 100) return p;
    return 100;
}

static const SysItem *current_list(int *outCount) {
    if (g_activeTab == 0) {
        *outCount = HOME_ITEM_COUNT;
        return g_homeItems;
    } else {
        *outCount = MEDIA_ITEM_COUNT;
        return g_mediaItems;
    }
}

static int current_idx(void) {
    return (g_activeTab == 0) ? g_gameIdx : g_mediaIdx;
}

static void set_current_idx(int v) {
    if (g_activeTab == 0) g_gameIdx = v;
    else g_mediaIdx = v;
}

/* =========================================================================
 * RENDER SCREENS
 * ========================================================================= */
static void render_boot(void) {
    if (g_bgTex[BG_BOOT]) {
        blit_texture(g_bgTex[BG_BOOT], 0.0f, 0.0f, C_WHITE);
    } else {
        draw_rect_fill(0, 0, SCR_W, SCR_H, C_BLACK);
    }
    update_and_draw_particles(1);

    int pulse = (int)(185.0f + 65.0f * sinf((float)g_animTick * 0.06f));
    const char *promptStr = g_langPT
        ? "Pressione o botao PS no seu controle."
        : "Press the PS button on your controller.";
    print_center(240, 58, promptStr, 0.56f, RGBA(235, 238, 248, pulse));

    /* Breathing outer concentric aura ring around the official circle PS logo */
    float rPulse = 34.0f + 3.0f * sinf((float)g_animTick * 0.06f);
    draw_circle_outline(240.0f, 146.0f, rPulse, RGBA(255, 255, 255, 85), 36);

    if (g_texBootBtn) {
        blit_texture(g_texBootBtn, 240.0f - 31.0f, 146.0f - 31.0f, C_WHITE);
    } else {
        draw_circle_outline(240.0f, 146.0f, 28.0f, C_WHITE, 36);
        draw_circle_fill(240.0f, 146.0f, 22.0f, C_WHITE, 36);
    }
}

static void render_login(void) {
    if (g_bgTex[BG_BOOT]) {
        blit_texture(g_bgTex[BG_BOOT], 0.0f, 0.0f, C_WHITE);
    } else {
        draw_rect_fill(0, 0, SCR_W, SCR_H, C_BLACK);
    }
    draw_rect_fill(0, 0, SCR_W, SCR_H, RGBA(6, 9, 18, 150));
    update_and_draw_particles(1);

    print_center(240, 32, g_langPT ? "Bem-vindo de volta ao PlayStation" : "Welcome Back to PlayStation", 0.66f, C_WHITE);
    print_center(240, 54, g_langPT ? "Quem esta usando este controle?" : "Who is using this controller?", 0.48f, C_MUTED);

    draw_circle_fill(240.0f, 126.0f, 30.0f, RGBA(34, 46, 74, 245), 36);
    draw_circle_outline(240.0f, 126.0f, 31.0f, C_WHITE, 36);
    if (g_texAvatar) {
        blit_texture(g_texAvatar, 240.0f - 9.0f, 126.0f - 9.0f, C_WHITE);
    }

    print_center(240, 166, "Usuario 1", 0.60f, C_WHITE);
    print_center(240, 186, g_langPT ? "[X] Entrar no Sistema" : "[X] Sign In", 0.47f, C_PS_GLOW);
    print_center(240, 236, g_langPT ? "+ Adicionar Usuario     Opcoes de Energia" : "+ Add User     Power Options", 0.42f, C_MUTED);
}

static void render_top_bar(void) {
    uint32_t gCol = (g_activeTab == 0) ? C_WHITE : C_MUTED;
    uint32_t mCol = (g_activeTab == 1) ? C_WHITE : C_MUTED;

    print_txt(22, 10, g_langPT ? "Jogos" : "Games", (g_activeTab == 0) ? 0.62f : 0.56f, gCol, 1);
    print_txt(80, 10, g_langPT ? "Midia" : "Media", (g_activeTab == 1) ? 0.62f : 0.56f, mCol, 1);

    if (g_activeTab == 0) {
        draw_rect_fill(22, 29, 38, 2, C_WHITE);
    } else {
        draw_rect_fill(80, 29, 36, 2, C_WHITE);
    }

    /* Search, Settings Gear, User Avatar, Clock */
    const int iconX[3] = { 340, 366, 394 };
    const int iconW[3] = { 22,  24,  24  };

    for (int i = 0; i < 3; i++) {
        int isFocused = (g_focusZone == ZONE_TOPBAR && g_topIdx == i && !g_ccOpen);
        if (isFocused) {
            draw_pill(iconX[i] - 2, 8, iconW[i] + 4, 22, C_GLASS_PILL, C_WHITE, 1);
        }
        if (i == 2) {
            if (g_texAvatar) {
                blit_texture(g_texAvatar, (float)(iconX[i] + 3), 10.0f, C_WHITE);
            } else {
                draw_pill(iconX[i] + 3, 10, 18, 18, C_PS_BLUE, C_WHITE, 1);
            }
            draw_rect_fill(iconX[i] + 17, 23, 4, 4, C_GREEN);
        } else if (i == 0) {
            draw_circle_outline((float)(iconX[i] + 9), 17.0f, 5.0f, C_WHITE, 16);
            draw_line_2d(iconX[i] + 13, 21, iconX[i] + 17, 25, C_WHITE);
        } else if (i == 1) {
            draw_circle_outline((float)(iconX[i] + 12), 19.0f, 6.0f, C_WHITE, 10);
            draw_circle_outline((float)(iconX[i] + 12), 19.0f, 2.0f, C_WHITE, 8);
        }
    }

    char clk[16];
    get_clock_str(clk, sizeof(clk));
    print_txt(428, 10, clk, 0.56f, C_OFFWHITE, 1);
}

static void render_carousel(const SysItem *list, int count, int selIdx) {
    float targetScroll = (selIdx > 2) ? (float)((selIdx - 2) * 40) : 0.0f;
    g_scrollOffset += (targetScroll - g_scrollOffset) * 0.28f;

    int curX = 22 - (int)g_scrollOffset;
    int baseY = 36;

    for (int i = 0; i < count; i++) {
        int isSel = (i == selIdx);
        int sz = isSel ? 48 : 34;
        int y = isSel ? baseY : (baseY + 4);

        if (curX + sz > -10 && curX < 490) {
            if (isSel) {
                uint32_t bCol = (g_focusZone == ZONE_CAROUSEL && !g_ccOpen) ? C_WHITE : C_PS_GLOW;
                draw_box(curX - 3, y - 3, sz + 6, sz + 6, RGBA(255, 255, 255, 32), bCol, 1);
                draw_rect_outline(curX - 2, y - 2, sz + 4, sz + 4, bCol);
            }

            const Texture *ic = isSel ? g_iconLg[list[i].iconId] : g_iconSm[list[i].iconId];
            if (ic) {
                blit_texture(ic, (float)curX, (float)y, C_WHITE);
            } else {
                draw_pill(curX, y, sz, sz, C_GLASS_CARD, isSel ? C_WHITE : C_DIM, 1);
            }

            if (isSel) {
                print_txt(curX + sz + 9, y + sz - 16, list[i].title, 0.50f, C_OFFWHITE, 1);
            }
        }

        curX += sz + (isSel ? 8 : 6);
    }
}

static void render_system_details(const SysItem *item) {
    int leftX = 24;

    print_txt(leftX, 114, item->kicker, 0.40f, C_PS_GLOW, 1);
    print_txt(leftX, 130, item->logoMain, 0.74f, C_WHITE, 1);
    print_txt(leftX, 156, item->tagline, 0.44f, C_OFFWHITE, 1);

    /* Official PS5 pill buttons: [Abrir] and [...] */
    int btnY = 198;
    int focusMain = (g_focusZone == ZONE_ACTION && g_actionIdx == 0 && !g_ccOpen);
    int focusDots = (g_focusZone == ZONE_ACTION && g_actionIdx == 1 && !g_ccOpen);

    draw_pill(leftX, btnY, 126, 26, focusMain ? C_GLASS_SEL : C_GLASS_PILL, focusMain ? C_WHITE : C_MUTED, 1);
    print_center(leftX + 63, btnY + 5, item->cta, 0.48f, focusMain ? C_BLACK : C_WHITE);

    int dotX = leftX + 134;
    draw_pill(dotX, btnY, 28, 26, focusDots ? C_GLASS_SEL : C_GLASS_PILL, focusDots ? C_WHITE : C_MUTED, 1);
    print_center(dotX + 14, btnY + 4, "...", 0.54f, focusDots ? C_BLACK : C_WHITE);

    /* Right-side PS5 System Info Card */
    int tx = 292, ty = 184;
    int focusCard = (g_focusZone == ZONE_CARDS && !g_ccOpen);
    draw_pill(tx, ty, 168, 56, C_GLASS_DARK, focusCard ? C_WHITE : RGBA(255, 255, 255, 50), 1);
    print_txt(tx + 10, ty + 6,  item->cardTag,   0.36f, C_PS_GLOW, 1);
    print_txt(tx + 10, ty + 20, item->cardTitle, 0.46f, C_WHITE,   1);
    print_txt(tx + 10, ty + 36, item->cardSub,   0.38f, C_MUTED,   1);

    if (!g_ccOpen) {
        draw_rect_fill(0, 251, SCR_W, 21, RGBA(4, 6, 12, 180));
        print_txt(14, 254, "[L/R] Jogos/Midia   [X] Abrir   [/\\] Configuracoes   [SELECT] Botao PS", 0.40f, C_MUTED, 1);
    }
}

static void render_control_center(void) {
    draw_rect_fill(0, 0, SCR_W, SCR_H, RGBA(4, 6, 14, 165));

    /* 3 Official PS5 System Cards (Zero games!) */
    draw_pill(20, 90, 144, 88, C_GLASS_CARD, C_PS_GLOW, 1);
    print_txt(28, 98,  "ARMAZENAMENTO SSD", 0.36f, C_PS_GLOW, 1);
    print_txt(28, 114, "667,2 GB Livres",   0.48f, C_WHITE,   1);
    print_txt(28, 132, "0 jogos instalados",0.40f, C_OFFWHITE,1);
    print_txt(28, 148, "M.2 Ultra-High Speed", 0.36f, C_MUTED, 1);
    draw_rect_fill(28, 164, 126, 4, C_BAR_BG);
    draw_rect_fill(28, 164, 6,   4, C_PS_GLOW);

    draw_pill(170, 90, 144, 88, C_GLASS_CARD, C_DIM, 1);
    print_txt(178, 98,  "NOTIFICACOES DO PS5", 0.36f, C_WHITE, 1);
    print_txt(178, 114, "Sistema Atualizado",  0.45f, C_WHITE, 1);
    print_txt(178, 132, "Versao 26.02-10.40",  0.39f, C_MUTED, 1);
    print_txt(178, 148, g_netEnabled ? "Rede PSN: Conectado" : "Rede PSN: Offline", 0.39f, g_netEnabled ? C_GREEN : C_MUTED, 1);

    char battStr[32];
    snprintf(battStr, sizeof(battStr), "Bateria: %d%%", get_battery_pct());
    draw_pill(320, 90, 140, 88, C_GLASS_CARD, C_DIM, 1);
    print_txt(328, 98,  "CONTROLE DUALSENSE", 0.36f, C_GOLD,  1);
    print_txt(328, 114, battStr,              0.46f, C_GREEN, 1);
    print_txt(328, 132, g_micMuted ? "Mic: Silenciado" : "Mic: Ativo", 0.40f, g_micMuted ? C_RED : C_OFFWHITE, 1);
    print_txt(328, 148, "Audio 3D Tempest ON", 0.38f, C_MUTED, 1);

    if (g_ccPowerPopup) {
        draw_pill(128, 26, 224, 58, C_GLASS_DARK, C_WHITE, 1);
        print_center(240, 34, "ENERGIA DO CONSOLE PS5", 0.44f, C_PS_GLOW);
        print_center(240, 50, "[X] Entrar no Modo de Repouso", 0.42f, C_WHITE);
        print_center(240, 66, "[Quadrado] Reiniciar   [/\\] Sair p/ XMB", 0.39f, C_GOLD);
    }

    int dockW = CC_ITEM_COUNT * 40 + 12;
    int dockX = (SCR_W - dockW) / 2;
    int dockY = 198;
    draw_pill(dockX, dockY, dockW, 38, C_GLASS_DARK, RGBA(255, 255, 255, 65), 1);

    for (int i = 0; i < CC_ITEM_COUNT; i++) {
        int ix = dockX + 8 + i * 40;
        int iy = dockY + 5;
        int isSel = (i == g_ccIdx);
        if (isSel) {
            draw_pill(ix, iy, 34, 28, C_WHITE, C_PS_GLOW, 1);
            print_center(ix + 17, iy + 6, g_ccItems[i].code, 0.46f, C_BLACK);
        } else {
            draw_pill(ix, iy, 34, 28, C_GLASS_PILL, 0, 0);
            print_center(ix + 17, iy + 6, g_ccItems[i].code, 0.44f, C_OFFWHITE);
        }
    }

    char infoLine[160];
    snprintf(infoLine, sizeof(infoLine), "%s  -  %s", g_ccItems[g_ccIdx].label, g_ccItems[g_ccIdx].desc);
    print_center(240, 241, infoLine, 0.43f, C_WHITE);
    print_center(240, 256, "[X] Confirmar   [O] ou [SELECT] Fechar Control Center", 0.39f, C_MUTED);
}

static void render_settings(void) {
    if (g_bgTex[BG_HOME]) {
        blit_texture(g_bgTex[BG_HOME], 0.0f, 0.0f, C_WHITE);
    } else {
        draw_rect_fill(0, 0, SCR_W, SCR_H, C_BLACK);
    }
    draw_rect_fill(0, 0, SCR_W, SCR_H, RGBA(6, 10, 20, 218));

    print_txt(22, 12, g_langPT ? "Configuracoes" : "Settings", 0.70f, C_WHITE, 1);
    char clk[16];
    get_clock_str(clk, sizeof(clk));
    print_txt(428, 14, clk, 0.55f, C_OFFWHITE, 1);
    draw_rect_fill(22, 36, 436, 1, RGBA(255, 255, 255, 45));

    int leftX = 20;
    for (int i = 0; i < SETTINGS_CAT_COUNT; i++) {
        int ry = 44 + i * 28;
        int isSel = (i == g_setCatIdx);
        if (isSel) {
            uint32_t fill = (!g_setInRows) ? C_WHITE : C_GLASS_PILL;
            uint32_t tc   = (!g_setInRows) ? C_BLACK : C_WHITE;
            draw_pill(leftX, ry, 144, 24, fill, C_PS_GLOW, 1);
            print_txt(leftX + 10, ry + 4, g_settings[i].cat, 0.45f, tc, g_setInRows);
        } else {
            draw_pill(leftX, ry, 144, 24, RGBA(18, 24, 38, 150), 0, 0);
            print_txt(leftX + 10, ry + 4, g_settings[i].cat, 0.44f, C_MUTED, 1);
        }
    }

    SettingCat *cat = &g_settings[g_setCatIdx];
    int rx = 176;
    print_txt(rx, 42, cat->cat, 0.58f, C_PS_GLOW, 1);
    print_txt(rx, 60, cat->sub, 0.39f, C_MUTED, 1);

    for (int j = 0; j < 4; j++) {
        int ry = 80 + j * 37;
        int isRowSel = (g_setInRows && j == g_setRowIdx);
        draw_pill(rx, ry, 284, 31, isRowSel ? C_GLASS_SEL : C_GLASS_CARD, C_PS_GLOW, isRowSel);
        uint32_t kCol = isRowSel ? C_BLACK : C_WHITE;
        uint32_t vCol = isRowSel ? C_PS_BLUE : C_PS_GLOW;
        print_txt(rx + 10, ry + 7, cat->rows[j].k, 0.43f, kCol, !isRowSel);

        float vw = text_width(cat->rows[j].v, 0.43f);
        print_txt(rx + 274 - (int)vw, ry + 7, cat->rows[j].v, 0.43f, vCol, !isRowSel);
    }

    if (g_setCatIdx == 3) {
        draw_rect_fill(rx, 232, 284, 7, C_BAR_BG);
        draw_rect_fill(rx, 232, 8,   7, C_PS_BLUE);
    }

    draw_rect_fill(0, 251, SCR_W, 21, RGBA(4, 6, 12, 195));
    print_txt(18, 254, g_setInRows
        ? "[X] Alternar Valor   [O] Voltar Categorias"
        : "[Direita / X] Entrar   [O] Voltar para a Tela Inicial", 0.40f, C_MUTED, 1);
}

static void render_modal(const SysItem *curItem) {
    draw_rect_fill(0, 0, SCR_W, SCR_H, C_OVERLAY);

    draw_pill(60, 40, 360, 192, C_GLASS_DARK, C_WHITE, 1);
    const Texture *ic = g_iconLg[curItem->iconId];
    if (ic) blit_texture(ic, 80.0f, 58.0f, C_WHITE);

    print_txt(138, 58, curItem->logoMain, 0.58f, C_WHITE, 1);
    print_txt(138, 80, curItem->kicker,   0.40f, C_PS_GLOW, 1);

    if (g_modalType == MODAL_LIBRARY) {
        print_txt(80, 120, "Nenhum jogo instalado no console PS5.", 0.48f, C_WHITE, 1);
        print_txt(80, 140, "Espaco livre no SSD M.2: 667,2 GB de 667,2 GB (100%).", 0.42f, C_MUTED, 1);
        print_txt(80, 160, "Esta e a interface limpa original de fabrica do PS5.", 0.42f, C_PS_GLOW, 1);
    } else if (g_modalType == MODAL_GALLERY) {
        print_txt(80, 120, "Nenhuma captura de tela ou videoclipe salvo.", 0.48f, C_WHITE, 1);
        print_txt(80, 140, "Use o botao Criar no controle DualSense para gravar.", 0.42f, C_MUTED, 1);
    } else if (g_modalType == MODAL_REMOTE) {
        print_txt(80, 118, "Codigo de Vinculacao do PS Remote Play:", 0.44f, C_MUTED, 1);
        print_txt(80, 138, "4829 - 7104", 0.72f, C_GOLD, 1);
        print_txt(80, 168, "Digite este codigo no aplicativo PS Remote Play.", 0.41f, C_OFFWHITE, 1);
    } else if (g_modalType == MODAL_SEARCH) {
        print_txt(80, 118, "Pesquisa do Sistema PS5:", 0.44f, C_MUTED, 1);
        draw_pill(80, 138, 320, 26, C_GLASS_PILL, C_PS_GLOW, 1);
        print_txt(90, 144, "> Configuracoes do Sistema, Rede, SSD_", 0.43f, C_WHITE, 1);
    } else if (g_modalType == MODAL_OPTIONS) {
        print_txt(80, 120, "Informacoes do Recurso Nativo do Sistema:", 0.46f, C_WHITE, 1);
        print_txt(80, 140, "Versao: Sistema PS5 Nativo (26.02-10.40.00)", 0.42f, C_MUTED, 1);
        print_txt(80, 160, "Local: Armazenamento Interno Ultra-High Speed", 0.42f, C_PS_GLOW, 1);
    } else {
        print_txt(80, 122, curItem->tagline, 0.44f, C_OFFWHITE, 1);
        char line[128];
        snprintf(line, sizeof(line), "%s: %s", curItem->cardTag, curItem->cardTitle);
        print_txt(80, 148, line, 0.44f, C_GOLD, 1);
    }

    print_center(240, 204, "[O] ou [X] Voltar para a Interface do PS5", 0.44f, C_PS_GLOW);
}

static void render_rest_mode(void) {
    draw_rect_fill(0, 0, SCR_W, SCR_H, C_BLACK);
    int glow = (int)(90.0f + 145.0f * (0.5f + 0.5f * sinf((float)g_animTick * 0.05f)));
    draw_rect_fill(40, 134, 400, 4, RGBA(255, 145, 0, glow));
    draw_rect_fill(90, 132, 300, 8, RGBA(255, 145, 0, (glow * 35) / 100));
    print_center(240, 156, "Modo de Repouso do PS5", 0.56f, RGBA(255, 180, 75, 255));
    print_center(240, 178, "Mantendo controles carregados e sistema em espera...", 0.42f, C_MUTED);
    print_center(240, 224, "Pressione o botao PS [SELECT / START / X] para religar", 0.44f, C_OFFWHITE);
}

/* =========================================================================
 * INPUT HANDLING
 * ========================================================================= */
static uint32_t read_pressed_buttons(SceCtrlData *pad, uint32_t *prevButtons) {
    sceCtrlPeekBufferPositive(pad, 1);
    uint32_t btns = pad->Buttons;

    /* Map analog stick deflection to D-Pad directions for smooth navigation */
    if (pad->Lx < 64)  btns |= PSP_CTRL_LEFT;
    if (pad->Lx > 192) btns |= PSP_CTRL_RIGHT;
    if (pad->Ly < 64)  btns |= PSP_CTRL_UP;
    if (pad->Ly > 192) btns |= PSP_CTRL_DOWN;

    uint32_t pressed = btns & ~(*prevButtons);
    *prevButtons = btns;
    return pressed;
}

static void handle_setting_toggle(SettingRow *r) {
    if (r->action == 1) {
        g_netEnabled = !g_netEnabled;
        snprintf(r->v, sizeof(r->v), "%s", g_netEnabled ? "Ativada" : "Desativada");
    } else if (r->action == 2) {
        g_cpuFast = !g_cpuFast;
        if (g_cpuFast) {
            scePowerSetClockFrequency(333, 333, 166);
            snprintf(r->v, sizeof(r->v), "333 MHz (Maximo)");
        } else {
            scePowerSetClockFrequency(222, 222, 111);
            snprintf(r->v, sizeof(r->v), "222 MHz (Padrao)");
        }
    } else if (r->action == 3) {
        g_langPT = !g_langPT;
        snprintf(r->v, sizeof(r->v), "%s", g_langPT ? "Portugues (Brasil)" : "English (US)");
    } else if (r->action == 4) {
        g_soundEnabled = !g_soundEnabled;
        snprintf(r->v, sizeof(r->v), "%s", g_soundEnabled ? "Ativado" : "Desativado");
    } else if (r->action == 5) {
        g_uiVolume = (g_uiVolume >= 100) ? 40 : (g_uiVolume + 20);
        snprintf(r->v, sizeof(r->v), "%d%%", g_uiVolume);
    } else if (r->action == 6) {
        g_particlesOn = !g_particlesOn;
        snprintf(r->v, sizeof(r->v), "%s", g_particlesOn ? "Ativado" : "Desativado");
    } else {
        char msg[128];
        snprintf(msg, sizeof(msg), "%s: %s", r->k, r->v);
        show_toast(msg);
    }
}

static void update_logic(uint32_t pressed) {
    if (g_state == STATE_BOOT) {
        if (pressed & (PSP_CTRL_CROSS | PSP_CTRL_START | PSP_CTRL_SELECT)) {
            play_sfx(&g_sfxBoot);
            g_state = STATE_LOGIN;
        }
        return;
    }

    if (g_state == STATE_LOGIN) {
        if (pressed & (PSP_CTRL_CROSS | PSP_CTRL_START)) {
            play_sfx(&g_sfxConfirm);
            g_state = STATE_HOME;
            show_toast("Bem-vindo ao PlayStation 5.");
        } else if (pressed & PSP_CTRL_CIRCLE) {
            play_sfx(&g_sfxBack);
            g_state = STATE_BOOT;
        }
        return;
    }

    if (g_state == STATE_REST) {
        if (pressed & (PSP_CTRL_CROSS | PSP_CTRL_START | PSP_CTRL_SELECT)) {
            play_sfx(&g_sfxBoot);
            g_state = STATE_BOOT;
        }
        return;
    }

    if (g_state == STATE_SETTINGS) {
        SettingCat *cat = &g_settings[g_setCatIdx];
        if (!g_setInRows) {
            if (pressed & PSP_CTRL_UP) {
                g_setCatIdx = (g_setCatIdx > 0) ? (g_setCatIdx - 1) : (SETTINGS_CAT_COUNT - 1);
                play_sfx(&g_sfxNav);
            } else if (pressed & PSP_CTRL_DOWN) {
                g_setCatIdx = (g_setCatIdx + 1) % SETTINGS_CAT_COUNT;
                play_sfx(&g_sfxNav);
            } else if (pressed & (PSP_CTRL_RIGHT | PSP_CTRL_CROSS)) {
                g_setInRows = 1;
                g_setRowIdx = 0;
                play_sfx(&g_sfxConfirm);
            } else if (pressed & (PSP_CTRL_CIRCLE | PSP_CTRL_TRIANGLE)) {
                play_sfx(&g_sfxBack);
                g_state = STATE_HOME;
            }
        } else {
            if (pressed & PSP_CTRL_UP) {
                g_setRowIdx = (g_setRowIdx > 0) ? (g_setRowIdx - 1) : 3;
                play_sfx(&g_sfxNav);
            } else if (pressed & PSP_CTRL_DOWN) {
                g_setRowIdx = (g_setRowIdx + 1) % 4;
                play_sfx(&g_sfxNav);
            } else if (pressed & (PSP_CTRL_LEFT | PSP_CTRL_CIRCLE)) {
                g_setInRows = 0;
                play_sfx(&g_sfxBack);
            } else if (pressed & PSP_CTRL_CROSS) {
                play_sfx(&g_sfxConfirm);
                handle_setting_toggle(&cat->rows[g_setRowIdx]);
            }
        }
        return;
    }

    if (g_state == STATE_MODAL) {
        if (pressed & (PSP_CTRL_CIRCLE | PSP_CTRL_CROSS)) {
            play_sfx(&g_sfxBack);
            g_state = STATE_HOME;
            g_modalType = MODAL_NONE;
        }
        return;
    }

    /* STATE_HOME */
    if (g_ccOpen) {
        if (pressed & (PSP_CTRL_SELECT | PSP_CTRL_START | PSP_CTRL_CIRCLE)) {
            if (g_ccPowerPopup) {
                g_ccPowerPopup = 0;
                play_sfx(&g_sfxBack);
            } else {
                g_ccOpen = 0;
                play_sfx(&g_sfxBack);
            }
        } else if (g_ccPowerPopup) {
            if (pressed & PSP_CTRL_CROSS) {
                play_sfx(&g_sfxBack);
                g_ccOpen = 0;
                g_ccPowerPopup = 0;
                g_state = STATE_REST;
            } else if (pressed & PSP_CTRL_SQUARE) {
                play_sfx(&g_sfxBoot);
                g_ccOpen = 0;
                g_ccPowerPopup = 0;
                g_state = STATE_BOOT;
            } else if (pressed & PSP_CTRL_TRIANGLE) {
                g_running = 0;
            }
        } else {
            if (pressed & PSP_CTRL_LEFT) {
                g_ccIdx = (g_ccIdx > 0) ? (g_ccIdx - 1) : (CC_ITEM_COUNT - 1);
                g_ccPowerPopup = 0;
                play_sfx(&g_sfxNav);
            } else if (pressed & PSP_CTRL_RIGHT) {
                g_ccIdx = (g_ccIdx + 1) % CC_ITEM_COUNT;
                g_ccPowerPopup = 0;
                play_sfx(&g_sfxNav);
            } else if (pressed & PSP_CTRL_CROSS) {
                const CCItem *it = &g_ccItems[g_ccIdx];
                play_sfx(&g_sfxConfirm);
                if (strcmp(it->id, "home") == 0) {
                    g_ccOpen = 0;
                    g_focusZone = ZONE_CAROUSEL;
                } else if (strcmp(it->id, "mic") == 0) {
                    g_micMuted = !g_micMuted;
                    show_toast(g_micMuted ? "Microfone silenciado." : "Microfone ativado.");
                } else if (strcmp(it->id, "sound") == 0) {
                    g_ccOpen = 0;
                    g_state = STATE_SETTINGS;
                    g_setCatIdx = 4;
                    g_setInRows = 1;
                } else if (strcmp(it->id, "power") == 0) {
                    g_ccPowerPopup = 1;
                } else {
                    char msg[160];
                    snprintf(msg, sizeof(msg), "%s: %s", it->label, it->desc);
                    show_toast(msg);
                }
            }
        }
        return;
    }

    /* Normal Home Navigation */
    if (pressed & (PSP_CTRL_SELECT | PSP_CTRL_START)) {
        g_ccOpen = 1;
        g_ccPowerPopup = 0;
        play_sfx(&g_sfxConfirm);
    } else if (pressed & PSP_CTRL_LTRIGGER) {
        if (g_activeTab != 0) {
            g_activeTab = 0;
            g_focusZone = ZONE_CAROUSEL;
            play_sfx(&g_sfxNav);
        }
    } else if (pressed & PSP_CTRL_RTRIGGER) {
        if (g_activeTab != 1) {
            g_activeTab = 1;
            g_focusZone = ZONE_CAROUSEL;
            play_sfx(&g_sfxNav);
        }
    } else if (pressed & PSP_CTRL_TRIANGLE) {
        play_sfx(&g_sfxConfirm);
        g_state = STATE_SETTINGS;
        g_setInRows = 0;
    } else if (pressed & PSP_CTRL_SQUARE) {
        play_sfx(&g_sfxConfirm);
        g_modalType = MODAL_OPTIONS;
        g_state = STATE_MODAL;
    } else if (g_focusZone == ZONE_TOPBAR) {
        if (pressed & PSP_CTRL_LEFT) {
            g_topIdx = (g_topIdx > 0) ? (g_topIdx - 1) : 2;
            play_sfx(&g_sfxNav);
        } else if (pressed & PSP_CTRL_RIGHT) {
            g_topIdx = (g_topIdx + 1) % 3;
            play_sfx(&g_sfxNav);
        } else if (pressed & PSP_CTRL_DOWN) {
            g_focusZone = ZONE_CAROUSEL;
            play_sfx(&g_sfxNav);
        } else if (pressed & PSP_CTRL_CROSS) {
            play_sfx(&g_sfxConfirm);
            if (g_topIdx == 0) {
                g_modalType = MODAL_SEARCH;
                g_state = STATE_MODAL;
            } else if (g_topIdx == 1) {
                g_state = STATE_SETTINGS;
                g_setInRows = 0;
            } else {
                show_toast("Perfil: Usuario 1 (Online na PSN)");
            }
        }
    } else if (g_focusZone == ZONE_CAROUSEL) {
        int count = 0;
        const SysItem *list = current_list(&count);
        int idx = current_idx();
        if ((pressed & PSP_CTRL_LEFT) && idx > 0) {
            set_current_idx(idx - 1);
            play_sfx(&g_sfxNav);
        } else if ((pressed & PSP_CTRL_RIGHT) && idx < count - 1) {
            set_current_idx(idx + 1);
            play_sfx(&g_sfxNav);
        } else if (pressed & PSP_CTRL_UP) {
            g_focusZone = ZONE_TOPBAR;
            play_sfx(&g_sfxNav);
        } else if (pressed & PSP_CTRL_DOWN) {
            g_focusZone = ZONE_ACTION;
            g_actionIdx = 0;
            play_sfx(&g_sfxNav);
        } else if (pressed & PSP_CTRL_CROSS) {
            play_sfx(&g_sfxConfirm);
            g_modalType = list[idx].modalType;
            g_state = STATE_MODAL;
        }
    } else if (g_focusZone == ZONE_ACTION) {
        if (pressed & (PSP_CTRL_UP | PSP_CTRL_CIRCLE)) {
            g_focusZone = ZONE_CAROUSEL;
            play_sfx(&g_sfxNav);
        } else if (pressed & PSP_CTRL_LEFT) {
            g_actionIdx = 0;
            play_sfx(&g_sfxNav);
        } else if (pressed & PSP_CTRL_RIGHT) {
            if (g_actionIdx == 0) g_actionIdx = 1;
            else g_focusZone = ZONE_CARDS;
            play_sfx(&g_sfxNav);
        } else if (pressed & PSP_CTRL_CROSS) {
            int count = 0;
            const SysItem *list = current_list(&count);
            play_sfx(&g_sfxConfirm);
            g_modalType = (g_actionIdx == 1) ? MODAL_OPTIONS : list[current_idx()].modalType;
            g_state = STATE_MODAL;
        }
    } else if (g_focusZone == ZONE_CARDS) {
        if (pressed & PSP_CTRL_LEFT) {
            g_focusZone = ZONE_ACTION;
            g_actionIdx = 1;
            play_sfx(&g_sfxNav);
        } else if (pressed & (PSP_CTRL_UP | PSP_CTRL_CIRCLE)) {
            g_focusZone = ZONE_CAROUSEL;
            play_sfx(&g_sfxNav);
        } else if (pressed & PSP_CTRL_CROSS) {
            play_sfx(&g_sfxConfirm);
            g_state = STATE_SETTINGS;
            g_setCatIdx = 3;
            g_setInRows = 0;
        }
    }
}

/* =========================================================================
 * ASSET LOADER
 * ========================================================================= */
static void load_all_assets(void) {
    g_bgTex[BG_BOOT]  = load_png_texture("assets/bg_boot.png");
    g_bgTex[BG_HOME]  = load_png_texture("assets/bg_home.png");
    g_bgTex[BG_STORE] = load_png_texture("assets/bg_store.png");
    g_bgTex[BG_PLUS]  = load_png_texture("assets/bg_plus.png");
    g_bgTex[BG_MEDIA] = load_png_texture("assets/bg_media.png");

    g_texBootBtn = load_png_texture("assets/ps_boot_btn.png");
    g_texAvatar  = load_png_texture("assets/avatar.png");

    static const char *iconNames[ICON_COUNT] = {
        "sys_store", "sys_explore", "sys_plus", "sys_remote",
        "sys_gallery", "sys_library", "sys_tv", "sys_music", "sys_apps"
    };

    for (int i = 0; i < ICON_COUNT; i++) {
        char pLg[64], pSm[64];
        snprintf(pLg, sizeof(pLg), "assets/%s_lg.png", iconNames[i]);
        snprintf(pSm, sizeof(pSm), "assets/%s_sm.png", iconNames[i]);
        g_iconLg[i] = load_png_texture(pLg);
        g_iconSm[i] = load_png_texture(pSm);
    }

    load_wav_clip(&g_sfxNav,     "audio/nav.wav");
    load_wav_clip(&g_sfxConfirm, "audio/confirm.wav");
    load_wav_clip(&g_sfxBack,    "audio/back.wav");
    load_wav_clip(&g_sfxBoot,    "audio/boot.wav");
}

/* =========================================================================
 * MAIN ENTRY POINT
 * ========================================================================= */
int main(int argc, char *argv[]) {
    setup_callbacks();
    scePowerSetClockFrequency(333, 333, 166);

    detect_base_dir((argc > 0) ? argv[0] : NULL);

    /* Init PSP Controller */
    sceCtrlSetSamplingCycle(0);
    sceCtrlSetSamplingMode(PSP_CTRL_MODE_ANALOG);

    /* Init PSP Hardware GU (32-bit TrueColor 480x272) */
    sceGuInit();
    sceGuStart(GU_DIRECT, g_displayList);
    sceGuDrawBuffer(GU_PSM_8888, (void *)0, BUF_W);
    sceGuDispBuffer(SCR_W, SCR_H, (void *)0x88000, BUF_W);
    sceGuDepthBuffer((void *)0x110000, BUF_W);
    sceGuOffset(2048 - (SCR_W / 2), 2048 - (SCR_H / 2));
    sceGuViewport(2048, 2048, SCR_W, SCR_H);
    sceGuDepthRange(65535, 0);
    sceGuScissor(0, 0, SCR_W, SCR_H);
    sceGuEnable(GU_SCISSOR_TEST);
    sceGuDisable(GU_DEPTH_TEST);
    sceGuShadeModel(GU_SMOOTH);
    sceGuEnable(GU_BLEND);
    sceGuBlendFunc(GU_ADD, GU_SRC_ALPHA, GU_ONE_MINUS_SRC_ALPHA, 0, 0);
    sceGuEnable(GU_TEXTURE_2D);
    sceGuFinish();
    sceGuSync(0, 0);

    sceDisplayWaitVblankStart();
    sceGuDisplay(GU_TRUE);

    init_fonts();
    init_particles();
    load_all_assets();

    pspAudioInit();
    pspAudioSetChannelCallback(0, audio_mixer_cb, NULL);

    SceCtrlData pad;
    uint32_t prevButtons = 0;
    sceCtrlPeekBufferPositive(&pad, 1);
    prevButtons = pad.Buttons;

    while (g_running) {
        g_animTick++;
        if ((g_animTick % 180) == 0) {
            scePowerTick(PSP_POWER_TICK_ALL);
        }

        uint32_t pressed = read_pressed_buttons(&pad, &prevButtons);
        update_logic(pressed);

        sceGuStart(GU_DIRECT, g_displayList);
        sceGuScissor(0, 0, SCR_W, SCR_H);
        sceGuEnable(GU_SCISSOR_TEST);
        sceGuDisable(GU_DEPTH_TEST);
        sceGuEnable(GU_BLEND);
        sceGuBlendFunc(GU_ADD, GU_SRC_ALPHA, GU_ONE_MINUS_SRC_ALPHA, 0, 0);

        sceGuClearColor(C_BLACK);
        sceGuClear(GU_COLOR_BUFFER_BIT);

        if (g_state == STATE_BOOT) {
            render_boot();
        } else if (g_state == STATE_LOGIN) {
            render_login();
        } else if (g_state == STATE_REST) {
            render_rest_mode();
        } else if (g_state == STATE_SETTINGS) {
            render_settings();
        } else {
            int count = 0;
            const SysItem *list = current_list(&count);
            int idx = current_idx();
            const SysItem *curItem = &list[idx];

            if (g_bgTex[curItem->bgId]) {
                blit_texture(g_bgTex[curItem->bgId], 0.0f, 0.0f, C_WHITE);
            } else {
                draw_rect_fill(0, 0, SCR_W, SCR_H, C_BLACK);
            }

            int warm = (strcmp(curItem->id, "explore") == 0 ||
                        strcmp(curItem->id, "library") == 0 ||
                        strcmp(curItem->id, "plus") == 0);
            update_and_draw_particles(warm);

            render_top_bar();
            render_carousel(list, count, idx);
            render_system_details(curItem);

            if (g_ccOpen) {
                render_control_center();
            }
            if (g_state == STATE_MODAL) {
                render_modal(curItem);
            }
        }

        if (g_toastTimer > 0 && g_toastMsg[0]) {
            g_toastTimer--;
            int tw = (int)text_width(g_toastMsg, 0.42f) + 26;
            if (tw > 290) tw = 290;
            int tx = 470 - tw;
            draw_pill(tx, 34, tw, 24, RGBA(20, 26, 42, 235), C_PS_GLOW, 1);
            print_txt(tx + 10, 39, g_toastMsg, 0.42f, C_WHITE, 1);
        }

        sceGuFinish();
        sceGuSync(0, 0);
        sceDisplayWaitVblankStart();
        sceGuSwapBuffers();
    }

    pspAudioEnd();
    intraFontShutdown();
    sceGuTerm();
    sceKernelExitGame();
    return 0;
}
