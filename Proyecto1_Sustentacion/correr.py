#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Proyecto 1 - Sistemas expertos (SISTE11-531) - Sustentacion final
Diagnostico de fallas en motocicletas carburadas a gasolina.

Solo biblioteca estandar de Python 3 (tkinter incluido).
  python correr.py             -> abre la interfaz grafica
  python correr.py --consola   -> consulta en consola (respaldo)
  python correr.py --prueba    -> corre los tres casos sin pantalla y verifica
"""
import json, os, sys, glob

AQUI = os.path.dirname(os.path.abspath(__file__))
UMBRAL = 0.20   # un hecho o una conclusion con certeza <= 0,20 no cuenta

# ----------------------------------------------------------------------
# Textos para el usuario (el motor no tiene conocimiento de motos:
# todo el conocimiento esta en bc.json; aqui solo hay etiquetas)
# ----------------------------------------------------------------------
HECHOS = {
    "sintoma_principal": dict(
        pregunta="¿Cuál es el problema principal de la moto?",
        corto="el síntoma principal",
        opciones=[("no_enciende", "No enciende"), ("pierde_fuerza", "Pierde fuerza"),
                  ("se_recalienta", "Se recalienta"), ("ruidos_raros", "Hace ruidos raros"),
                  ("tirones_al_andar", "Da tirones al andar")]),
    "llave_gasolina_abierta": dict(
        pregunta="¿La llave de paso de la gasolina (debajo del tanque) está abierta?",
        corto="si la llave de la gasolina está abierta",
        opciones=[("si", "Sí, está abierta"), ("no", "No, está cerrada")]),
    "intensidad_luces_tablero": dict(
        pregunta="Al abrir el switch, ¿con qué fuerza se ven las luces del tablero y suena el pito?",
        corto="la intensidad de las luces del tablero",
        opciones=[("alta", "Fuerte, normal"), ("baja", "Débil o apagada")]),
    "bujia_humeda": dict(
        pregunta="Al sacar la bujía, ¿la punta está mojada de gasolina?",
        corto="si la bujía está húmeda",
        opciones=[("si", "Sí, está mojada"), ("no", "No, está seca")]),
    "hay_chispa_bujia": dict(
        pregunta="Al apoyar la bujía contra el cilindro y dar arranque, ¿salta chispa?",
        corto="si salta chispa en la bujía",
        opciones=[("si", "Sí, salta chispa"), ("no", "No salta chispa")]),
    "humo_negro_escape": dict(
        pregunta="¿Sale humo negro por el mofle?",
        corto="si sale humo negro por el escape",
        opciones=[("si", "Sí"), ("no", "No")]),
    "km_sin_cambiar_filtro": dict(
        pregunta="¿Cuántos kilómetros lleva la moto sin cambiar el filtro de aire?",
        corto="los kilómetros sin cambiar el filtro de aire", numerico=True),
    "nivel_aceite": dict(
        pregunta="¿Cómo está el nivel de aceite del motor?",
        corto="el nivel de aceite",
        opciones=[("bajo", "Bajo"), ("normal", "Normal")]),
    "ubicacion_ruido": dict(
        pregunta="¿De dónde viene el ruido o golpeteo?",
        corto="la ubicación del ruido",
        opciones=[("ninguno", "No hay ruido raro"), ("cadena_trasera", "De la cadena / rueda trasera"),
                  ("motor_arriba", "De la parte alta del motor")]),
    "falla_al_acelerar": dict(
        pregunta="Al abrir el acelerador, ¿la moto se ahoga o falla?",
        corto="si falla al acelerar",
        opciones=[("si", "Sí, se ahoga o falla"), ("no", "No, responde bien")]),
}

DIAGNOSTICOS = {
    "llave_gasolina_cerrada_casa": "Llave de gasolina cerrada",
    "bateria_descargada_casa": "Batería descargada",
    "bujia_ahogada_casa": "Bujía ahogada (húmeda)",
    "nivel_aceite_bajo_casa": "Nivel de aceite bajo",
    "cadena_destemplada_casa": "Cadena destemplada",
    "filtro_aire_sucio_casa": "Filtro de aire sucio",
    "carburador_sucio_taller": "Carburador sucio",
    "flote_carburador_pegado_taller": "Flote del carburador pegado",
    "mezcla_pobre_carburador_taller": "Mezcla pobre en el carburador",
    "bobina_encendido_taller": "Falla en la bobina de encendido",
    "valvulas_descalibradas_taller": "Válvulas descalibradas",
    "desgaste_anillos_cilindro_taller": "Desgaste de anillos y cilindro",
}

def etiqueta_valor(hecho, valor):
    for v, t in HECHOS.get(hecho, {}).get("opciones", []):
        if v == valor:
            return t
    return str(valor)

def diag_texto(codigo):
    base = DIAGNOSTICOS.get(codigo, codigo)
    donde = "se corrige en casa" if codigo.endswith("_casa") else "hay que llevarla al taller"
    return "%s - %s" % (base, donde)

def fc(x):
    s = "%.3f" % round(x + 1e-12, 3)
    if s.endswith("0"):
        s = s[:-1]
    return s.replace(".", ",")

def cumple_txt(p):
    h, op, v = p
    return "%s %s %s" % (h, "=" if op == "==" else ">", v)

# ----------------------------------------------------------------------
# Motor de inferencia
# ----------------------------------------------------------------------
class Hecho:
    def __init__(self, valor, cf, origen=""):
        self.valor, self.cf, self.origen = valor, cf, origen

class Consulta:
    """Una consulta: base de hechos + encadenamiento hibrido.
    Hacia adelante: el sintoma principal abre solo su grupo de reglas.
    Hacia atras: dentro del grupo, por prioridad, pregunta un dato a la vez,
    solo cuando una regla viva lo necesita."""

    def __init__(self, bc):
        self.reglas = bc["reglas"]
        self.hechos = {}
        self.historial = []     # (hecho, valor, cf, regla_o_None)
        self._pidio = {}        # hecho -> regla que lo pidio

    # --- base de hechos
    def responder(self, hecho, valor, cf=1.0, origen=""):
        self.hechos[hecho] = Hecho(valor, cf, origen)
        self.historial.append((hecho, valor, cf, self._pidio.get(hecho)))

    # --- grupo de reglas abierto por el sintoma (encadenamiento hacia adelante)
    def grupo(self):
        s = self.hechos.get("sintoma_principal")
        if s is None:
            return []
        g = [r for r in self.reglas
             if r["si"][0][0] == "sintoma_principal" and r["si"][0][2] == s.valor]
        return sorted(g, key=lambda r: -r["prioridad"])

    # --- evaluar una regla con los hechos conocidos
    def evaluar(self, r):
        usados = []
        for i, (h, op, v) in enumerate(r["si"]):
            f = self.hechos.get(h)
            if f is None:
                return dict(estado="pendiente", hecho=h, usados=usados, idx=i)
            if f.cf <= UMBRAL:
                return dict(estado="descartada", idx=i, usados=usados, hecho=h,
                            motivo="el dato %s se dio con certeza %s, que no supera %s" % (h, fc(f.cf), fc(UMBRAL)))
            if op == "==":
                ok = (f.valor == v)
            else:
                try:
                    ok = float(f.valor) > float(v)
                except (TypeError, ValueError):
                    ok = False
            if not ok:
                if op == "==":
                    m = "%s es «%s» y la regla exige «%s»" % (h, f.valor, v)
                else:
                    m = "%s es %s y la regla exige más de %s" % (h, f.valor, v)
                return dict(estado="descartada", idx=i, usados=usados, hecho=h, motivo=m)
            usados.append((h, f.valor, f.cf))
        cf = r["cf"] * min(c for _, _, c in usados)
        if cf <= UMBRAL:
            return dict(estado="descartada", idx=len(r["si"]) - 1, usados=usados, hecho="",
                        motivo="la certeza resultante (%s) no supera %s" % (fc(cf), fc(UMBRAL)))
        return dict(estado="disparada", cf=cf, usados=usados)

    # --- siguiente paso: pregunta o fin
    def siguiente(self):
        if "sintoma_principal" not in self.hechos:
            return ("pregunta", "sintoma_principal", None)
        for r in self.grupo():
            ev = self.evaluar(r)
            if ev["estado"] == "pendiente":
                self._pidio.setdefault(ev["hecho"], r)
                return ("pregunta", ev["hecho"], r)
        return ("fin", None, None)

    # --- resultado
    def resultado(self):
        cands, descartadas = [], []
        for r in self.grupo():
            ev = self.evaluar(r)
            if ev["estado"] == "disparada":
                cands.append((r, ev))
            elif ev["estado"] == "descartada":
                descartadas.append((r, ev))
        cands.sort(key=lambda t: (-t[0]["prioridad"], -t[1]["cf"]))
        tipo = "sin_conclusion" if not cands else ("conflicto" if len(cands) > 1 else "concluye")
        return dict(tipo=tipo, candidatas=cands, descartadas=descartadas)

    # ------------------------------------------------------------------
    # EL PORQUE: por que te pregunto esto (nombra la regla y el dato que falta)
    # ------------------------------------------------------------------
    def porque(self, hecho, regla):
        if regla is None:
            return ("EL PORQUÉ DE ESTA PREGUNTA\n\n"
                    "Pregunto por el síntoma principal porque es el dato que decide qué grupo de reglas "
                    "se abre (encadenamiento hacia adelante). Con él descarto de entrada las reglas de "
                    "los otros síntomas y evito hacer preguntas que no vienen al caso.")
        ev = self.evaluar(regla)
        lineas = ["EL PORQUÉ DE ESTA PREGUNTA", "",
                  "Te pregunto %s porque la regla %s (prioridad %d) necesita ese dato para poder concluir "
                  "«%s»." % (HECHOS[hecho]["corto"], regla["id"], regla["prioridad"],
                             DIAGNOSTICOS.get(regla["entonces"][1], regla["entonces"][1])), "",
                  "La regla %s exige:" % regla["id"]]
        for (h, op, v) in regla["si"]:
            f = self.hechos.get(h)
            if h == hecho:
                est = "<- FALTA este dato"
            elif f is not None:
                est = "(ya lo sé: %s)" % (f.valor)
            else:
                est = "(todavía no se pregunta)"
            lineas.append("   • %s   %s" % (cumple_txt((h, op, v)), est))
        lineas += ["", "Esto es el porqué de la pregunta: dice qué regla pide el dato. "
                       "La conclusión y cómo se llegó a ella se explican al terminar (el cómo)."]
        return "\n".join(lineas)

    # ------------------------------------------------------------------
    # EL COMO: conclusion, reglas usadas, el porque de la regla y la cuenta del FC
    # ------------------------------------------------------------------
    def como(self):
        res = self.resultado()
        out = []
        if res["tipo"] == "sin_conclusion":
            out.append("SIN CONCLUSIÓN")
            out.append("El sistema no inventa un diagnóstico: con estos datos ninguna regla del grupo se cumple.")
            out.append("")
            out.append("¿Por qué las reglas que podían escribirla no lo hicieron?")
            for r, ev in res["descartadas"]:
                out.append("   • %s (prioridad %d, FC %s) → %s. %s" % (
                    r["id"], r["prioridad"], fc(r["cf"]), DIAGNOSTICOS.get(r["entonces"][1], r["entonces"][1]),
                    "No se cumple porque " + ev["motivo"] + "."))
            dudosos = [(h, f) for h, f in self.hechos.items() if f.cf < 1.0 and h != "sintoma_principal"]
            if dudosos:
                out.append("")
                out.append("Datos que se dieron con duda: " + "; ".join(
                    "%s (certeza %s)" % (h, fc(f.cf)) for h, f in dudosos) + ".")
            out.append("")
            out.append("Recomendación: llevar la moto a revisión en un taller.")
            return "\n".join(out)

        # hay conclusion
        r0, ev0 = res["candidatas"][0]
        out.append("CONCLUSIÓN: " + diag_texto(r0["entonces"][1]))
        out.append("Factor de certeza (FC): " + fc(ev0["cf"]))
        out.append("")
        if res["tipo"] == "conflicto":
            out.append("HAY CONFLICTO: %d reglas candidatas llegan a conclusiones distintas." % len(res["candidatas"]))
            for r, ev in res["candidatas"]:
                out.append("   • %s: %s (prioridad %d, FC %s)" % (
                    r["id"], DIAGNOSTICOS.get(r["entonces"][1], r["entonces"][1]), r["prioridad"], fc(ev["cf"])))
            r1 = res["candidatas"][1][0]
            out.append("Va primero %s porque su prioridad (%d) es mayor que la de %s (%d)." % (
                r0["id"], r0["prioridad"], r1["id"], r1["prioridad"]))
            out.append("Las demás quedan como alternativas por si la primera no resuelve la falla.")
            out.append("")
        out.append("CÓMO LLEGUÉ A ESTA CONCLUSIÓN")
        for k, (r, ev) in enumerate(res["candidatas"]):
            titulo = "Regla %s" % r["id"] if k == 0 else "Alternativa: regla %s" % r["id"]
            out.append("")
            out.append("%s (prioridad %d, FC de la regla %s):" % (titulo, r["prioridad"], fc(r["cf"])))
            for i, (h, op, v) in enumerate(r["si"]):
                _, val, c = ev["usados"][i]
                out.append("   %s %s   [dato dado: %s, certeza %s]" % (
                    "SI" if i == 0 else "Y ", cumple_txt((h, op, v)), val, fc(c)))
            out.append("   ENTONCES diagnostico = %s" % r["entonces"][1])
            out.append("   Porque: " + r["porque"])
            cs = [c for _, _, c in ev["usados"]]
            out.append("   Cuenta del FC: FC de la regla × el menor FC de las condiciones")
            out.append("      = %s × mín(%s) = %s × %s = %s" % (
                fc(r["cf"]), "; ".join(fc(c) for c in cs), fc(r["cf"]), fc(min(cs)), fc(ev["cf"])))
        if res["descartadas"]:
            out.append("")
            out.append("Reglas del grupo que se descartaron:")
            for r, ev in res["descartadas"]:
                out.append("   • %s: %s." % (r["id"], ev["motivo"]))
        return "\n".join(out)


def cargar_bc():
    with open(os.path.join(AQUI, "bc.json"), encoding="utf-8") as f:
        return json.load(f)

def cargar_casos():
    casos = []
    for ruta in sorted(glob.glob(os.path.join(AQUI, "casos", "*.json"))):
        with open(ruta, encoding="utf-8") as f:
            casos.append(json.load(f))
    return casos

def correr_caso_auto(bc, caso, cambios=None):
    """Responde con los datos del caso (para la prueba). cambios: {hecho: (valor, cf)}"""
    c = Consulta(bc)
    while True:
        t, h, r = c.siguiente()
        if t == "fin":
            return c
        d = caso["hechos"][h]
        v, cf = d["valor"], d["cf"]
        if cambios and h in cambios:
            v, cf = cambios[h]
        c.responder(h, v, cf, d.get("origen", ""))

# ----------------------------------------------------------------------
# Prueba sin pantalla
# ----------------------------------------------------------------------
def prueba():
    bc, casos = cargar_bc(), cargar_casos()
    esperado = {"concluye": ("concluye", "bujia_ahogada_casa"),
                "no_concluye": ("sin_conclusion", None),
                "conflicto": ("conflicto", "llave_o_bateria")}
    for caso in casos:
        c = correr_caso_auto(bc, caso)
        res = c.resultado()
        print("=" * 70)
        print("CASO:", caso["caso"])
        print("Preguntas hechas (%d):" % len(c.historial),
              [h for h, *_ in c.historial])
        print(c.como())
    # verificaciones
    c1 = correr_caso_auto(bc, casos[0]).resultado()
    assert c1["tipo"] == "concluye" and c1["candidatas"][0][0]["id"] == "r03"
    assert abs(c1["candidatas"][0][1]["cf"] - 0.595) < 1e-9 and "diagnostico" not in casos[0]["hechos"]
    c2 = correr_caso_auto(bc, casos[1]).resultado()
    assert c2["tipo"] == "sin_conclusion"
    c3 = correr_caso_auto(bc, casos[2]).resultado()
    assert c3["tipo"] == "conflicto" and [r["id"] for r, _ in c3["candidatas"]] == ["r02", "r03"]
    # el docente cambia un dato: luces del caso 3 pasan a "alta" -> ya no hay conflicto
    c3b = correr_caso_auto(bc, casos[2], {"intensidad_luces_tablero": ("alta", 1.0)}).resultado()
    assert c3b["tipo"] == "concluye" and c3b["candidatas"][0][0]["id"] == "r03"
    # cambiar el kilometraje del caso 2 a 6000 -> concluye r06
    c2b = correr_caso_auto(bc, casos[1], {"km_sin_cambiar_filtro": (6000, 1.0)}).resultado()
    assert c2b["tipo"] == "concluye" and c2b["candidatas"][0][0]["id"] == "r06"
    print("\nTODAS LAS PRUEBAS PASARON")

# ----------------------------------------------------------------------
# Consola (respaldo)
# ----------------------------------------------------------------------
def consola():
    bc = cargar_bc()
    c = Consulta(bc)
    print("Sistema experto: fallas en motos carburadas. (escribe 'por que' para el porqué)\n")
    while True:
        t, h, r = c.siguiente()
        if t == "fin":
            break
        info = HECHOS[h]
        print(info["pregunta"])
        ops = info.get("opciones")
        if ops:
            for i, (v, tx) in enumerate(ops, 1):
                print("  %d) %s" % (i, tx))
        while True:
            x = input("> ").strip().lower()
            if x in ("por que", "porque", "por qué", "?"):
                print(c.porque(h, r)); continue
            try:
                if ops:
                    val = ops[int(x) - 1][0]
                else:
                    val = float(x)
                break
            except (ValueError, IndexError):
                print("Respuesta no válida.")
        cert = input("Certeza de tu respuesta (0 a 100, Enter = 100): ").strip()
        cf = (float(cert) / 100.0) if cert else 1.0
        c.responder(h, val, cf)
    print("\n" + c.como())

# ----------------------------------------------------------------------
# Interfaz grafica (tkinter)
# ----------------------------------------------------------------------
def gui():
    import tkinter as tk
    from tkinter import ttk, messagebox
    import tkinter.font as tkfont

    bc, casos = cargar_bc(), cargar_casos()
    MANUAL = "Manual: el usuario responde"
    nombres = [MANUAL] + ["%s - %s" % (cs["rol"].replace("_", " ").capitalize(), cs["caso"]) for cs in casos]

    raiz = tk.Tk()
    raiz.title("Diagnóstico de fallas en motos carburadas - Sistema experto")
    raiz.geometry("1240x820")
    raiz.minsize(1000, 700)
    for n, s in (("TkDefaultFont", 13), ("TkTextFont", 13), ("TkMenuFont", 13)):
        try:
            tkfont.nametofont(n).configure(size=s)
        except tk.TclError:
            pass
    f_tit = tkfont.Font(family="TkDefaultFont", size=17, weight="bold")
    f_preg = tkfont.Font(family="TkDefaultFont", size=16, weight="bold")
    f_peq = tkfont.Font(family="TkDefaultFont", size=11, slant="italic")
    f_txt = tkfont.Font(family="TkDefaultFont", size=13)
    f_neg = tkfont.Font(family="TkDefaultFont", size=13, weight="bold")

    estado = {"c": None, "caso": None, "pend": None}

    # ---- barra superior
    top = ttk.Frame(raiz, padding=8)
    top.pack(fill="x")
    tk.Label(top, text="Sistema experto: fallas en motocicletas carburadas", font=f_tit).pack(anchor="w")
    barra = ttk.Frame(top)
    barra.pack(fill="x", pady=(6, 0))
    ttk.Label(barra, text="Caso:").pack(side="left")
    cb_caso = ttk.Combobox(barra, values=nombres, state="readonly", width=70)
    cb_caso.current(0)
    cb_caso.pack(side="left", padx=6)
    b_iniciar = ttk.Button(barra, text="Iniciar consulta")
    b_iniciar.pack(side="left", padx=4)
    b_reglas = ttk.Button(barra, text="Ver reglas")
    b_reglas.pack(side="left", padx=4)

    # ---- zona media
    medio = ttk.Frame(raiz, padding=(8, 0))
    medio.pack(fill="x")
    izq = ttk.LabelFrame(medio, text=" Consulta ", padding=10)
    izq.pack(side="left", fill="both", expand=True, padx=(0, 6))
    der = ttk.LabelFrame(medio, text=" Lo que ya se respondió ", padding=10)
    der.pack(side="left", fill="both", expand=True)

    lbl_preg = tk.Label(izq, text="Elige un caso y pulsa «Iniciar consulta».", font=f_preg,
                        wraplength=560, justify="left", anchor="w")
    lbl_preg.pack(fill="x")
    zona_resp = ttk.Frame(izq)
    zona_resp.pack(fill="x", pady=8)
    fila_cert = ttk.Frame(izq)
    fila_cert.pack(fill="x")
    ttk.Label(fila_cert, text="¿Qué tan seguro estás de la respuesta?").pack(side="left")
    var_cert = tk.StringVar(value="100")
    cb_cert = ttk.Combobox(fila_cert, textvariable=var_cert, state="readonly", width=6,
                           values=[str(x) for x in range(100, 20, -5)])
    cb_cert.pack(side="left", padx=6)
    ttk.Label(fila_cert, text="%").pack(side="left")
    lbl_caso = tk.Label(izq, text="", font=f_peq, wraplength=560, justify="left", anchor="w", fg="#555555")
    lbl_caso.pack(fill="x", pady=(6, 0))
    fila_b = ttk.Frame(izq)
    fila_b.pack(fill="x", pady=(8, 0))
    b_resp = ttk.Button(fila_b, text="Responder")
    b_resp.pack(side="left")
    b_porque = ttk.Button(fila_b, text="¿Por qué me preguntas esto?")
    b_porque.pack(side="left", padx=8)

    txt_hist = tk.Text(der, height=10, width=60, font=f_txt, wrap="word", state="disabled")
    txt_hist.pack(fill="both", expand=True)

    # ---- explicacion
    abajo = ttk.LabelFrame(raiz, text=" Conclusión y explicación ", padding=8)
    abajo.pack(fill="both", expand=True, padx=8, pady=8)
    sb = ttk.Scrollbar(abajo)
    sb.pack(side="right", fill="y")
    txt = tk.Text(abajo, font=f_txt, wrap="word", yscrollcommand=sb.set, state="disabled", height=14)
    txt.pack(fill="both", expand=True)
    sb.config(command=txt.yview)
    txt.tag_configure("titulo", font=f_tit, foreground="#0b5394")
    txt.tag_configure("neg", font=f_neg)
    txt.tag_configure("rojo", font=f_tit, foreground="#a61c00")
    txt.tag_configure("verde", font=f_tit, foreground="#38761d")

    var_resp = tk.StringVar()
    entrada = {"w": None}

    def escribir(widget, contenido, tags=None):
        widget.config(state="normal")
        widget.delete("1.0", "end")
        widget.insert("1.0", contenido)
        widget.config(state="disabled")

    def limpiar_resp():
        for w in zona_resp.winfo_children():
            w.destroy()
        entrada["w"] = None

    def mostrar_explicacion(texto, tag_primera=None):
        txt.config(state="normal")
        txt.delete("1.0", "end")
        lineas = texto.split("\n")
        for i, ln in enumerate(lineas):
            tag = None
            if i == 0 and tag_primera:
                tag = tag_primera
            elif ln.isupper() or ln.startswith(("CÓMO", "EL PORQUÉ", "HAY CONFLICTO", "CONCLUSIÓN")):
                tag = "neg"
            elif ln.startswith(("Regla ", "Alternativa:")):
                tag = "neg"
            if tag:
                txt.insert("end", ln + "\n", tag)
            else:
                txt.insert("end", ln + "\n")
        txt.config(state="disabled")

    def refrescar_hist():
        c = estado["c"]
        s = ""
        for h, v, cf, _r in c.historial:
            s += "• %s\n    → %s   (certeza %s%%)\n" % (
                HECHOS[h]["pregunta"], etiqueta_valor(h, v), int(round(cf * 100)))
        escribir(txt_hist, s)
        txt_hist.config(state="normal"); txt_hist.see("end"); txt_hist.config(state="disabled")

    def preparar_pregunta(h, r):
        info = HECHOS[h]
        estado["pend"] = (h, r)
        lbl_preg.config(text=info["pregunta"])
        limpiar_resp()
        caso = estado["caso"]
        dato = caso["hechos"].get(h) if caso else None
        pre_val = str(dato["valor"]) if dato else ""
        pre_cf = int(round(dato["cf"] * 100)) if dato else 100
        var_resp.set(pre_val if info.get("opciones") else pre_val)
        if info.get("opciones"):
            for v, t in info["opciones"]:
                tk.Radiobutton(zona_resp, text=t, value=v, variable=var_resp, font=f_txt,
                               anchor="w").pack(fill="x", anchor="w")
        else:
            e = ttk.Entry(zona_resp, textvariable=var_resp, width=14, font=f_txt)
            e.pack(anchor="w")
            e.focus_set()
            entrada["w"] = e
        vals = list(cb_cert["values"])
        if str(pre_cf) not in vals:
            vals.append(str(pre_cf))
            vals.sort(key=lambda x: -int(x))
            cb_cert.config(values=vals)
        var_cert.set(str(pre_cf))
        if dato:
            lbl_caso.config(text="Dato del caso: %s (origen: %s)" % (dato["valor"], dato.get("origen", "")))
        else:
            lbl_caso.config(text="")
        b_resp.config(state="normal")
        b_porque.config(state="normal")

    def paso():
        c = estado["c"]
        t, h, r = c.siguiente()
        if t == "fin":
            fin()
        else:
            preparar_pregunta(h, r)

    def fin():
        c = estado["c"]
        limpiar_resp()
        lbl_caso.config(text="")
        b_resp.config(state="disabled")
        b_porque.config(state="disabled")
        res = c.resultado()
        if res["tipo"] == "sin_conclusion":
            lbl_preg.config(text="Consulta terminada: el sistema no concluye.")
            mostrar_explicacion(c.como(), "rojo")
        else:
            lbl_preg.config(text="Consulta terminada.")
            mostrar_explicacion(c.como(), "verde")
        estado["pend"] = None

    def iniciar():
        i = cb_caso.current()
        estado["caso"] = None if i <= 0 else casos[i - 1]
        estado["c"] = Consulta(bc)
        escribir(txt_hist, "")
        escribir(txt, "")
        paso()

    def responder():
        if estado["c"] is None or estado["pend"] is None:
            return
        h, r = estado["pend"]
        v = var_resp.get().strip()
        if not v:
            messagebox.showinfo("Falta la respuesta", "Elige o escribe una respuesta.")
            return
        if HECHOS[h].get("numerico"):
            try:
                v = float(v.replace(",", "."))
                if v == int(v):
                    v = int(v)
            except ValueError:
                messagebox.showinfo("Respuesta no válida", "Escribe un número.")
                return
        try:
            cf = int(var_cert.get()) / 100.0
        except ValueError:
            cf = 1.0
        dato = estado["caso"]["hechos"].get(h) if estado["caso"] else None
        estado["c"].responder(h, v, cf, dato.get("origen", "") if dato else "")
        refrescar_hist()
        paso()

    def porque():
        if estado["pend"] is None:
            return
        h, r = estado["pend"]
        mostrar_explicacion(estado["c"].porque(h, r), "titulo")

    def ver_reglas():
        w = tk.Toplevel(raiz)
        w.title("Reglas de la base de conocimiento")
        w.geometry("980x640")
        t = tk.Text(w, font=f_txt, wrap="word")
        t.pack(fill="both", expand=True)
        for r in sorted(bc["reglas"], key=lambda x: -x["prioridad"]):
            t.insert("end", "%s   prioridad %d   FC %s\n" % (r["id"], r["prioridad"], fc(r["cf"])), "n")
            for i, p in enumerate(r["si"]):
                t.insert("end", "   %s %s\n" % ("SI" if i == 0 else "Y ", cumple_txt(p)))
            t.insert("end", "   ENTONCES %s = %s\n\n" % tuple(r["entonces"]))
        t.tag_configure("n", font=f_neg)
        t.config(state="disabled")

    b_iniciar.config(command=iniciar)
    b_resp.config(command=responder, state="disabled")
    b_porque.config(command=porque, state="disabled")
    b_reglas.config(command=ver_reglas)
    raiz.bind("<Return>", lambda e: responder())
    raiz.mainloop()

if __name__ == "__main__":
    if "--prueba" in sys.argv:
        prueba()
    elif "--consola" in sys.argv:
        consola()
    else:
        try:
            gui()
        except ImportError:
            print("No se encontró tkinter; abriendo la consola.")
            consola()
