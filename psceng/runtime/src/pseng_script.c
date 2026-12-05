/*
 * PsEng — despacho de scripts.
 *  - C++: hooks fracos pse_cpp_ready / pse_cpp_update (se o projeto não tem C++,
 *    os símbolos não existem e nada é chamado).
 *  - Lua: quando compilado com -DPSE_WITH_LUA. O código vem de ps_lua_source
 *    (gerado pelo exportador: blocos + Lua escrito pelo usuário).
 */
#include <stdio.h>
#include <string.h>
#include "pse_config.h"   /* gerado pelo exportador: PSE_WITH_LUA */
#include "pseng.h"
#include "pseng_script.h"

extern void pse_cpp_ready(void) __attribute__((weak));
extern void pse_cpp_update(float dt) __attribute__((weak));

#if PSE_WITH_LUA
#include "lua.h"
#include "lauxlib.h"
#include "lualib.h"

extern const char *ps_lua_source; /* gerado pelo exportador (NULL se vazio) */
static lua_State *L;
static int lua_ok;

static int l_get_pos(lua_State *s)
{
    float x, y;
    if (!pse_get_pos(luaL_checkstring(s, 1), &x, &y)) return 0;
    lua_pushnumber(s, x);
    lua_pushnumber(s, y);
    return 2;
}
static int l_set_pos(lua_State *s)
{
    lua_pushboolean(s, pse_set_pos(luaL_checkstring(s, 1), (float)luaL_checknumber(s, 2), (float)luaL_checknumber(s, 3)));
    return 1;
}
static int l_move(lua_State *s)
{
    lua_pushboolean(s, pse_move(luaL_checkstring(s, 1), (float)luaL_checknumber(s, 2), (float)luaL_checknumber(s, 3)));
    return 1;
}
static int l_set_vel(lua_State *s)
{
    lua_pushboolean(s, pse_set_vel(luaL_checkstring(s, 1), (float)luaL_checknumber(s, 2), (float)luaL_checknumber(s, 3)));
    return 1;
}
static int l_grounded(lua_State *s)
{
    lua_pushboolean(s, pse_grounded(luaL_checkstring(s, 1)));
    return 1;
}
static int l_pressed(lua_State *s)
{
    lua_pushboolean(s, pse_pressed(luaL_checkstring(s, 1)));
    return 1;
}
static int l_print(lua_State *s)
{
    pse_print(luaL_tolstring(s, 1, NULL));
    return 0;
}
static int l_time(lua_State *s)
{
    lua_pushnumber(s, pse_time());
    return 1;
}

static void lua_report(void)
{
    const char *msg = lua_tostring(L, -1);
    pse_platform_log(msg ? msg : "(erro de Lua)");
    lua_pop(L, 1);
}

/* chama uma função global sem argumentos ou com dt, se existir */
static void lua_call_hook(const char *name, int with_dt, float dt)
{
    lua_getglobal(L, name);
    if (!lua_isfunction(L, -1)) { lua_pop(L, 1); return; }
    int nargs = 0;
    if (with_dt) { lua_pushnumber(L, dt); nargs = 1; }
    if (lua_pcall(L, nargs, 0, 0) != LUA_OK) {
        lua_report();
        lua_ok = 0; /* para de chamar scripts após erro */
    }
}

static void lua_start(void)
{
    if (!ps_lua_source) return;
    L = luaL_newstate();
    if (!L) return;
    luaL_openlibs(L);

    lua_newtable(L);
    static const luaL_Reg api[] = {
        {"get_pos", l_get_pos}, {"set_pos", l_set_pos}, {"move", l_move},
        {"set_vel", l_set_vel}, {"grounded", l_grounded}, {"pressed", l_pressed},
        {"print", l_print}, {"time", l_time}, {NULL, NULL}
    };
    luaL_setfuncs(L, api, 0);
    lua_setglobal(L, "pse");

    if (luaL_loadstring(L, ps_lua_source) != LUA_OK || lua_pcall(L, 0, 0, 0) != LUA_OK) {
        lua_report();
        return;
    }
    lua_ok = 1;
}

static void lua_frame(float dt, int first)
{
    if (!L || !lua_ok) return;
    if (first) { lua_call_hook("__blocks_ready", 0, 0); lua_call_hook("on_ready", 0, 0); }
    if (!lua_ok) return;
    lua_call_hook("__blocks_update", 1, dt);
    if (lua_ok) lua_call_hook("on_update", 1, dt);
}

static void lua_stop(void)
{
    if (L) lua_close(L);
    L = NULL;
}
#else
static void lua_start(void) {}
static void lua_frame(float dt, int first) { (void)dt; (void)first; }
static void lua_stop(void) {}
#endif

/* ---------- API pública ao laço ---------- */

void pse_script_start(void)
{
    lua_start();
}

void pse_script_frame(float dt, int first)
{
    if (first && pse_cpp_ready) pse_cpp_ready();
    if (pse_cpp_update) pse_cpp_update(dt);
    lua_frame(dt, first);
}

void pse_script_stop(void)
{
    lua_stop();
}
