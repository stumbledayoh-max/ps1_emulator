/*
 * PsEng runtime — núcleo independente de plataforma.
 * Transformações (column-vector, linhas-maiores), câmera, recorte near,
 * sombreamento flat e rasterização com z-buffer, tudo em float e 32 bits ARGB.
 */
#include "pseng.h"

#include <math.h>
#include <stdlib.h>
#include <string.h>

#define MAX_NODES 256
#define FIXED_DT  (1.0f / 60.0f)
#define PI_F      3.14159265f

typedef struct { float m[16]; } Mat4; /* m[r*4+c] */

static PsNodeDef g_nodes[MAX_NODES];
static Mat4      g_world[MAX_NODES];
static int       g_count;
static uint32_t *g_color;
static float    *g_depth;
static int       g_w, g_h;
static uint32_t  g_clear;

/* ---------- matrizes ---------- */

static Mat4 mat_identity(void)
{
    Mat4 r; memset(&r, 0, sizeof r);
    r.m[0] = r.m[5] = r.m[10] = r.m[15] = 1.0f;
    return r;
}

static Mat4 mat_mul(const Mat4 *a, const Mat4 *b)
{
    Mat4 r;
    for (int i = 0; i < 4; i++)
        for (int j = 0; j < 4; j++) {
            float s = 0.0f;
            for (int k = 0; k < 4; k++) s += a->m[i*4+k] * b->m[k*4+j];
            r.m[i*4+j] = s;
        }
    return r;
}

static Mat4 mat_trs(const float p[3], const float rdeg[3], const float s[3])
{
    float ax = rdeg[0] * PI_F / 180.0f, ay = rdeg[1] * PI_F / 180.0f, az = rdeg[2] * PI_F / 180.0f;
    float cx = cosf(ax), sx = sinf(ax), cy = cosf(ay), sy = sinf(ay), cz = cosf(az), sz = sinf(az);
    Mat4 R = mat_identity();
    /* R = Rz * Ry * Rx */
    float Rx[16] = {1,0,0,0, 0,cx,-sx,0, 0,sx,cx,0, 0,0,0,1};
    float Ry[16] = {cy,0,sy,0, 0,1,0,0, -sy,0,cy,0, 0,0,0,1};
    float Rz[16] = {cz,-sz,0,0, sz,cz,0,0, 0,0,1,0, 0,0,0,1};
    Mat4 mx, my, mz;
    memcpy(mx.m, Rx, sizeof Rx); memcpy(my.m, Ry, sizeof Ry); memcpy(mz.m, Rz, sizeof Rz);
    Mat4 t1 = mat_mul(&my, &mx);
    R = mat_mul(&mz, &t1);
    for (int i = 0; i < 3; i++) { R.m[i*4+0] *= s[0]; R.m[i*4+1] *= s[1]; R.m[i*4+2] *= s[2]; }
    R.m[3] = p[0]; R.m[7] = p[1]; R.m[11] = p[2];
    return R;
}

static void mat_transform(const Mat4 *m, const float in[3], float out[4])
{
    for (int r = 0; r < 4; r++)
        out[r] = m->m[r*4+0]*in[0] + m->m[r*4+1]*in[1] + m->m[r*4+2]*in[2] + m->m[r*4+3];
}

static Mat4 mat_perspective(float fov_deg, float aspect, float zn, float zf)
{
    Mat4 r; memset(&r, 0, sizeof r);
    float f = 1.0f / tanf(fov_deg * PI_F / 360.0f);
    r.m[0]  = f / aspect;
    r.m[5]  = f;
    r.m[10] = (zf + zn) / (zn - zf);
    r.m[11] = 2.0f * zf * zn / (zn - zf);
    r.m[14] = -1.0f;
    return r;
}

/* View = inversa rígida da câmera (ignora escala). */
static Mat4 mat_view_from_world(const Mat4 *cw)
{
    float a[3][3];
    for (int c = 0; c < 3; c++) {
        float len = sqrtf(cw->m[0*4+c]*cw->m[0*4+c] + cw->m[1*4+c]*cw->m[1*4+c] + cw->m[2*4+c]*cw->m[2*4+c]);
        if (len < 1e-6f) len = 1.0f;
        for (int r = 0; r < 3; r++) a[r][c] = cw->m[r*4+c] / len;
    }
    Mat4 v = mat_identity();
    /* view3 = A^T */
    for (int r = 0; r < 3; r++)
        for (int c = 0; c < 3; c++) v.m[r*4+c] = a[c][r];
    float p[3] = { cw->m[3], cw->m[7], cw->m[11] };
    for (int r = 0; r < 3; r++)
        v.m[r*4+3] = -(v.m[r*4+0]*p[0] + v.m[r*4+1]*p[1] + v.m[r*4+2]*p[2]);
    return v;
}

/* ---------- rasterização ---------- */

static float edge_fn(float ax, float ay, float bx, float by, float px, float py)
{
    return (bx - ax) * (py - ay) - (by - ay) * (px - ax);
}

/* v = {x, y, depth} em pixels de tela. depth_test=0 ignora z (overlay 2D). */
static void raster_tri(const float v[3][3], uint32_t col, int depth_test)
{
    float E = edge_fn(v[0][0], v[0][1], v[1][0], v[1][1], v[2][0], v[2][1]);
    if (fabsf(E) < 1e-9f) return;

    float minx = v[0][0], maxx = v[0][0], miny = v[0][1], maxy = v[0][1];
    for (int i = 1; i < 3; i++) {
        if (v[i][0] < minx) minx = v[i][0];
        if (v[i][0] > maxx) maxx = v[i][0];
        if (v[i][1] < miny) miny = v[i][1];
        if (v[i][1] > maxy) maxy = v[i][1];
    }
    int x0 = (int)floorf(minx), x1 = (int)ceilf(maxx);
    int y0 = (int)floorf(miny), y1 = (int)ceilf(maxy);
    if (x0 < 0) x0 = 0;
    if (y0 < 0) y0 = 0;
    if (x1 > g_w - 1) x1 = g_w - 1;
    if (y1 > g_h - 1) y1 = g_h - 1;

    for (int py = y0; py <= y1; py++) {
        for (int px = x0; px <= x1; px++) {
            float cx = px + 0.5f, cy = py + 0.5f;
            float w0 = edge_fn(v[1][0], v[1][1], v[2][0], v[2][1], cx, cy);
            float w1 = edge_fn(v[2][0], v[2][1], v[0][0], v[0][1], cx, cy);
            float w2 = edge_fn(v[0][0], v[0][1], v[1][0], v[1][1], cx, cy);
            if (E < 0) { w0 = -w0; w1 = -w1; w2 = -w2; }
            if (w0 < 0 || w1 < 0 || w2 < 0) continue;
            float s = 1.0f / (w0 + w1 + w2);
            int idx = py * g_w + px;
            if (depth_test) {
                float d = (w0*v[0][2] + w1*v[1][2] + w2*v[2][2]) * s;
                if (d < g_depth[idx]) { g_depth[idx] = d; g_color[idx] = col; }
            } else {
                g_color[idx] = col;
            }
        }
    }
}

static uint32_t shade(uint32_t base, float nx, float ny, float nz)
{
    /* luz direcional fixa + luz ambiente; faces em ambos os lados */
    float L[3] = { 0.45f, 0.80f, 0.40f };
    float ll = sqrtf(L[0]*L[0] + L[1]*L[1] + L[2]*L[2]);
    float d = fabsf((nx*L[0] + ny*L[1] + nz*L[2]) / ll);
    float k = 0.35f + 0.65f * d;
    uint32_t r = (uint32_t)(((base >> 16) & 0xFF) * k);
    uint32_t g = (uint32_t)(((base >> 8) & 0xFF) * k);
    uint32_t b = (uint32_t)((base & 0xFF) * k);
    return (base & 0xFF000000u) | (r << 16) | (g << 8) | b;
}

/* Recorte de polígono contra near (clip.z + clip.w >= 0), Sutherland-Hodgman. */
typedef struct { float c[4]; } CV;

static int clip_near(const CV in[3], CV out[4])
{
    int n = 0;
    for (int i = 0; i < 3; i++) {
        const CV *a = &in[i], *b = &in[(i + 1) % 3];
        float da = a->c[2] + a->c[3], db = b->c[2] + b->c[3];
        if (da >= 0) out[n++] = *a;
        if ((da >= 0) != (db >= 0)) {
            float t = da / (da - db);
            CV p;
            for (int k = 0; k < 4; k++) p.c[k] = a->c[k] + (b->c[k] - a->c[k]) * t;
            out[n++] = p;
        }
    }
    return n;
}

static void raster_clip_tri(const CV in[3], uint32_t col)
{
    CV poly[4];
    int n = clip_near(in, poly);
    if (n < 3) return;
    float sv[4][3];
    for (int i = 0; i < n; i++) {
        float iw = 1.0f / poly[i].c[3];
        float ndcx = poly[i].c[0] * iw, ndcy = poly[i].c[1] * iw, ndcz = poly[i].c[2] * iw;
        sv[i][0] = (ndcx + 1.0f) * 0.5f * g_w;
        sv[i][1] = (1.0f - ndcy) * 0.5f * g_h;
        sv[i][2] = ndcz;
    }
    for (int i = 1; i + 1 < n; i++) {
        float t[3][3];
        memcpy(t[0], sv[0], sizeof t[0]);
        memcpy(t[1], sv[i], sizeof t[1]);
        memcpy(t[2], sv[i + 1], sizeof t[2]);
        raster_tri(t, col, 1);
    }
}

/* ---------- geometria ---------- */

static const float CUBE_V[12][3][3] = {
    /* +Z */ {{-.5f,-.5f,.5f},{.5f,-.5f,.5f},{.5f,.5f,.5f}}, {{-.5f,-.5f,.5f},{.5f,.5f,.5f},{-.5f,.5f,.5f}},
    /* -Z */ {{.5f,-.5f,-.5f},{-.5f,-.5f,-.5f},{-.5f,.5f,-.5f}}, {{.5f,-.5f,-.5f},{-.5f,.5f,-.5f},{.5f,.5f,-.5f}},
    /* +X */ {{.5f,-.5f,.5f},{.5f,-.5f,-.5f},{.5f,.5f,-.5f}}, {{.5f,-.5f,.5f},{.5f,.5f,-.5f},{.5f,.5f,.5f}},
    /* -X */ {{-.5f,-.5f,-.5f},{-.5f,-.5f,.5f},{-.5f,.5f,.5f}}, {{-.5f,-.5f,-.5f},{-.5f,.5f,.5f},{-.5f,.5f,-.5f}},
    /* +Y */ {{-.5f,.5f,.5f},{.5f,.5f,.5f},{.5f,.5f,-.5f}}, {{-.5f,.5f,.5f},{.5f,.5f,-.5f},{-.5f,.5f,-.5f}},
    /* -Y */ {{-.5f,-.5f,-.5f},{.5f,-.5f,-.5f},{.5f,-.5f,.5f}}, {{-.5f,-.5f,-.5f},{.5f,-.5f,.5f},{-.5f,-.5f,.5f}},
};
static const float PLANE_V[2][3][3] = {
    {{-.5f,0,-.5f},{-.5f,0,.5f},{.5f,0,.5f}}, {{-.5f,0,-.5f},{.5f,0,.5f},{.5f,0,-.5f}}
};

static void draw_mesh(int i, const Mat4 *vp)
{
    const PsNodeDef *n = &g_nodes[i];
    const Mat4 *M = &g_world[i];
    Mat4 mvp = mat_mul(vp, M);
    int tris = n->shape == PS_SHAPE_PLANE ? 2 : 12;
    for (int t = 0; t < tris; t++) {
        const float (*lv)[3] = n->shape == PS_SHAPE_PLANE ? PLANE_V[t] : CUBE_V[t];
        float wv[3][3];
        CV cv[3];
        for (int k = 0; k < 3; k++) {
            float tmp[4];
            mat_transform(M, lv[k], tmp);
            wv[k][0] = tmp[0]; wv[k][1] = tmp[1]; wv[k][2] = tmp[2];
            mat_transform(&mvp, lv[k], cv[k].c);
        }
        float ax = wv[1][0]-wv[0][0], ay = wv[1][1]-wv[0][1], az = wv[1][2]-wv[0][2];
        float bx = wv[2][0]-wv[0][0], by = wv[2][1]-wv[0][1], bz = wv[2][2]-wv[0][2];
        float nx = ay*bz - az*by, ny = az*bx - ax*bz, nz = ax*by - ay*bx;
        float nl = sqrtf(nx*nx + ny*ny + nz*nz);
        if (nl < 1e-9f) continue;
        uint32_t col = shade(n->color, nx/nl, ny/nl, nz/nl);
        raster_clip_tri(cv, col);
    }
}

static void draw_rect2d(int i, float camx, float camy)
{
    const PsNodeDef *n = &g_nodes[i];
    float hw = n->size[0] * 0.5f, hh = n->size[1] * 0.5f;
    float corners[4][3] = { {-hw,-hh,0}, {hw,-hh,0}, {hw,hh,0}, {-hw,hh,0} };
    float sp[4][2];
    for (int k = 0; k < 4; k++) {
        float o[4];
        mat_transform(&g_world[i], corners[k], o);
        sp[k][0] = o[0] - camx + g_w * 0.5f;
        sp[k][1] = o[1] - camy + g_h * 0.5f;
    }
    for (int t = 0; t < 2; t++) {
        int ids[3] = { 0, 1, 2 };
        if (t == 1) { ids[1] = 2; ids[2] = 3; }
        float tri[3][3];
        for (int k = 0; k < 3; k++) {
            tri[k][0] = sp[ids[k]][0];
            tri[k][1] = sp[ids[k]][1];
            tri[k][2] = 0;
        }
        raster_tri(tri, n->color, 0);
    }
}

/* ---------- atualização ---------- */

static void compute_worlds(void)
{
    for (int i = 0; i < g_count; i++) {
        Mat4 local = mat_trs(g_nodes[i].pos, g_nodes[i].rot, g_nodes[i].scale);
        int p = g_nodes[i].parent;
        if (p >= 0 && p < i) g_world[i] = mat_mul(&g_world[p], &local);
        else                 g_world[i] = local;
    }
}

static void update_input(uint32_t btn)
{
    float dx = 0, dy = 0;
    if (btn & PSE_BTN_LEFT)  dx -= 1;
    if (btn & PSE_BTN_RIGHT) dx += 1;
    if (btn & PSE_BTN_UP)    dy -= 1;
    if (btn & PSE_BTN_DOWN)  dy += 1;
    if (dx == 0 && dy == 0) return;
    for (int i = 0; i < g_count; i++) {
        if (!g_nodes[i].controllable) continue;
        if (g_nodes[i].type == PS_T_MESH3D) {
            /* 3D: movimento no plano XZ */
            g_nodes[i].pos[0] += dx * 3.0f * FIXED_DT;
            g_nodes[i].pos[2] += dy * 3.0f * FIXED_DT;
        } else {
            /* 2D: pixels, y para baixo */
            g_nodes[i].pos[0] += dx * 120.0f * FIXED_DT;
            g_nodes[i].pos[1] += dy * 120.0f * FIXED_DT;
        }
    }
}

/* ---------- loop ---------- */

void pseng_run(const PsSceneDef *scene, int max_frames)
{
    if (!scene) return;
    g_count = scene->node_count > MAX_NODES ? MAX_NODES : scene->node_count;
    memcpy(g_nodes, scene->nodes, sizeof(PsNodeDef) * g_count);
    g_w = scene->width;
    g_h = scene->height;
    g_clear = scene->clear_color;
    g_color = malloc(sizeof(uint32_t) * g_w * g_h);
    g_depth = malloc(sizeof(float) * g_w * g_h);
    if (!g_color || !g_depth) return;

    pse_platform_init(g_w, g_h);

    for (int frame = 0; (max_frames < 0 || frame < max_frames) && pse_platform_running(); frame++) {
        update_input(pse_platform_poll());
        compute_worlds();

        for (int i = 0; i < g_w * g_h; i++) { g_color[i] = g_clear; g_depth[i] = 1e30f; }

        /* câmera 3D ativa = primeira CAMERA3D */
        int cam3 = -1, cam2 = -1;
        for (int i = 0; i < g_count; i++) {
            if (cam3 < 0 && g_nodes[i].type == PS_T_CAMERA3D) cam3 = i;
            if (cam2 < 0 && g_nodes[i].type == PS_T_CAMERA2D) cam2 = i;
        }

        if (cam3 >= 0) {
            Mat4 view = mat_view_from_world(&g_world[cam3]);
            Mat4 proj = mat_perspective(g_nodes[cam3].fov > 0 ? g_nodes[cam3].fov : 60.0f,
                                        (float)g_w / (float)g_h, 0.1f, 200.0f);
            Mat4 vp = mat_mul(&proj, &view);
            for (int i = 0; i < g_count; i++)
                if (g_nodes[i].type == PS_T_MESH3D) draw_mesh(i, &vp);
        }

        float camx = 0, camy = 0;
        if (cam2 >= 0) { camx = g_world[cam2].m[3]; camy = g_world[cam2].m[7]; }
        for (int i = 0; i < g_count; i++)
            if (g_nodes[i].type == PS_T_RECT2D) draw_rect2d(i, camx, camy);

        pse_platform_present(g_color, g_w, g_h);
    }

    pse_platform_shutdown();
    free(g_color);
    free(g_depth);
    g_color = NULL;
    g_depth = NULL;
}
