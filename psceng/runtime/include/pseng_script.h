/*
 * PsEng — API de scripts. A mesma API é usada por Lua, bloquinhos (que geram
 * Lua) e C++. Os nomes são os nomes dos nós na cena.
 *
 * Hooks opcionais que o seu código pode definir:
 *   C++:  extern "C" void pse_cpp_ready(void);      // 1º quadro
 *         extern "C" void pse_cpp_update(float dt); // todo quadro
 *   Lua:  function on_ready() end / function on_update(dt) end
 */
#ifndef PSENG_SCRIPT_H
#define PSENG_SCRIPT_H

#ifdef __cplusplus
extern "C" {
#endif

/* Nós */
int   pse_find(const char *name);                        /* índice ou -1 */
int   pse_get_pos(const char *name, float *x, float *y);
int   pse_set_pos(const char *name, float x, float y);
int   pse_move(const char *name, float dx, float dy);
int   pse_set_vel(const char *name, float vx, float vy); /* corpos dinâmicos */
int   pse_grounded(const char *name);                    /* corpo dinâmico no chão */

/* Entrada: "up" "down" "left" "right" "cross" "circle" "start" "select" */
int   pse_pressed(const char *button);

/* Utilidades */
void  pse_print(const char *text);                       /* saída de depuração */
float pse_time(void);                                    /* segundos de jogo */

/* Interno ao runtime (chamado pelo laço principal) */
void  pse_script_start(void);
void  pse_script_frame(float dt, int first);
void  pse_script_stop(void);

#ifdef __cplusplus
}
#endif
#endif
