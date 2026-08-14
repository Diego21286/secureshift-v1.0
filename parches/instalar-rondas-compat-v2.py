#!/usr/bin/env python3
from pathlib import Path
import sys

ROOT = Path.cwd()
app_path = ROOT / "frontend/src/App.jsx"
shell_path = ROOT / "frontend/src/components/AppShell.jsx"
css_path = ROOT / "frontend/src/styles/index.css"

for p in (app_path, shell_path, css_path):
    if not p.exists():
        print(f"ERROR: no encontré {p}")
        print("Ejecutá este script desde la raíz de SecureShift.")
        sys.exit(1)

def backup(path):
    bak = path.with_suffix(path.suffix + ".bak-rondas-v2")
    if not bak.exists():
        bak.write_text(path.read_text(encoding="utf-8"), encoding="utf-8")

def insert_before(text, block, anchors, label):
    if block.strip() in text:
        return text
    found = []
    for anchor in anchors:
        pos = text.find(anchor)
        if pos != -1:
            found.append((pos, anchor))
    if not found:
        print(f"ERROR: no encontré un punto seguro para insertar {label}.")
        sys.exit(1)
    pos, anchor = sorted(found, key=lambda x: x[0])[0]
    print(f"Insertando {label} antes de: {anchor.splitlines()[-1]}")
    return text[:pos] + block + text[pos:]

# App.jsx
backup(app_path)
app = app_path.read_text(encoding="utf-8")

if "import Rondas from './pages/Rondas';" not in app:
    anchors = [
        "import GuardiaNovedades from './pages/GuardiaNovedades';",
        "import Asignaciones from './pages/Asignaciones';",
        "import Guardia from './pages/Guardia';"
    ]
    anchor = next((a for a in anchors if a in app), None)
    if not anchor:
        print("ERROR: no encontré un import conocido para agregar Rondas.")
        sys.exit(1)
    app = app.replace(
        anchor,
        anchor + "\nimport Rondas from './pages/Rondas';\nimport GuardiaRondas from './pages/GuardiaRondas';",
        1
    )

admin_route = """      <Route
        path="/admin/rondas"
        element={
          <ProtectedRoute roles={['admin', 'supervisor']}>
            <Rondas />
          </ProtectedRoute>
        }
      />

"""

if 'path="/admin/rondas"' not in app:
    app = insert_before(
        app,
        admin_route,
        [
            '      <Route\n        path="/admin/incidencias"',
            '      <Route\n        path="/admin/asignaciones"',
            '      <Route\n        path="/admin/turnos"',
            '      <Route\n        path="/guardia"'
        ],
        "ruta /admin/rondas"
    )

guard_route = """      <Route
        path="/guardia/rondas"
        element={
          <ProtectedRoute roles={['guardia']}>
            <GuardiaRondas />
          </ProtectedRoute>
        }
      />

"""

if 'path="/guardia/rondas"' not in app:
    app = insert_before(
        app,
        guard_route,
        [
            '      <Route\n        path="/guardia/novedades"',
            '      <Route\n        path="/guardia/incidencias"',
            '      <Route\n        path="/guardia"'
        ],
        "ruta /guardia/rondas"
    )

app_path.write_text(app, encoding="utf-8")

# AppShell.jsx
backup(shell_path)
shell = shell_path.read_text(encoding="utf-8")

if 'to="/admin/rondas"' not in shell:
    anchors = [
        '          <NavLink to="/admin/asignaciones">Asignaciones</NavLink>',
        '          <NavLink to="/admin/turnos">Turnos</NavLink>',
        '          <NavLink to="/admin/servicios">Servicios</NavLink>'
    ]
    anchor = next((a for a in anchors if a in shell), None)
    if not anchor:
        print("ERROR: no encontré un punto del menú Admin para agregar Rondas.")
        sys.exit(1)
    shell = shell.replace(
        anchor,
        anchor + '\n          <NavLink to="/admin/rondas">Rondas</NavLink>',
        1
    )

if 'to="/guardia/rondas"' not in shell:
    anchors = [
        '          <NavLink to="/guardia">Mi servicio</NavLink>',
        '          <NavLink to="/guardia/novedades">Novedades</NavLink>',
        '          <NavLink to="/guardia/incidencias">Incidencias</NavLink>'
    ]
    anchor = next((a for a in anchors if a in shell), None)
    if not anchor:
        print("ERROR: no encontré un punto del menú Guardia para agregar Rondas.")
        sys.exit(1)
    shell = shell.replace(
        anchor,
        anchor + '\n          <NavLink to="/guardia/rondas">Rondas</NavLink>',
        1
    )

shell_path.write_text(shell, encoding="utf-8")

# CSS
backup(css_path)
css = css_path.read_text(encoding="utf-8")
marker = "/* Rondas y puntos QR */"

if marker not in css:
    css += r"""

/* Rondas y puntos QR */
.round-checks{display:grid;grid-template-columns:1fr 1fr;gap:.75rem;margin:1rem 0}
.round-list,.round-execution-list,.guard-round-list,.guard-round-points,.round-detail-points{display:grid;gap:.75rem}
.round-card,.round-execution-card,.guard-round-card{border:1px solid #ebe5de;border-radius:16px;padding:1rem;display:grid;align-items:center;gap:1rem}
.round-card{grid-template-columns:minmax(0,1fr) auto}
.round-card.selected{border-color:#123f33;box-shadow:0 0 0 2px rgba(18,63,51,.07)}
.round-card>div:first-child,.guard-round-card>div:first-child{display:grid;gap:.25rem}
.round-card-title,.round-card-actions,.qr-card-actions{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap}
.round-card span,.round-card small,.guard-round-card span,.guard-round-card small{color:#74807c}
.round-point-description{margin:1rem 0}
.qr-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem;margin-top:1rem}
.qr-card{position:relative;border:1px solid #ebe5de;border-radius:18px;padding:1rem;display:grid;gap:.55rem;align-content:start}
.qr-card img{width:min(220px,100%);aspect-ratio:1;object-fit:contain;justify-self:center}
.qr-card>span,.qr-card>small{color:#74807c}
.qr-order{position:absolute;top:10px;left:10px;width:32px;height:32px;display:grid;place-items:center;border-radius:10px;background:#123f33;color:white;font-weight:900}
.round-execution-card{grid-template-columns:minmax(0,1fr) auto auto auto}
.round-progress{display:grid;justify-items:center}
.round-progress strong{font-size:1.3rem;color:#123f33}
.round-status-completada{background:#dfeee8;color:#123f33}
.round-status-en_curso{background:#fff0d8;color:#825012}
.round-status-cancelada{background:#eee9e4;color:#6d625a}
.round-detail-points article{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:.8rem;border-bottom:1px solid #eee9e3;padding:.8rem 0}
.round-point-state{width:36px;height:36px;display:grid;place-items:center;border-radius:12px;background:#eee9e4;color:#6d625a;font-weight:900}
.round-point-state.done{background:#123f33;color:white}
.guard-round-context{display:flex;justify-content:space-between;align-items:center;gap:1rem}
.guard-round-card{grid-template-columns:minmax(0,1fr) auto}
.round-live-head{display:flex;justify-content:space-between;gap:1rem;align-items:center}
.round-progress-bar{height:12px;background:#ece8e2;border-radius:999px;overflow:hidden;margin:1rem 0}
.round-progress-bar span{display:block;height:100%;background:#123f33;border-radius:inherit;transition:width .25s ease}
.next-round-point{background:#f8f4ed;border-radius:14px;padding:1rem;display:grid;gap:.2rem}
.qr-camera{min-height:330px;background:#17231f;border-radius:18px;overflow:hidden;position:relative;display:grid;place-items:center}
.qr-camera video{width:100%;max-height:520px;display:none;object-fit:cover}
.qr-camera.active video{display:block}
.qr-camera canvas{display:none}
.qr-camera-placeholder{color:white;display:grid;gap:.3rem;text-align:center;padding:2rem}
.manual-qr{margin-top:1rem;padding-top:1rem;border-top:1px solid #eee9e3}
.manual-qr>div:last-child{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.6rem}
.guard-round-point{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:.8rem;border:1px solid #ebe5de;border-radius:14px;padding:.85rem}
.guard-round-point>span:first-child{width:38px;height:38px;display:grid;place-items:center;background:#eee9e4;border-radius:12px;font-weight:900}
.guard-round-point.done{border-color:#cadfd6;background:#f7fbf9}
.guard-round-point.done>span:first-child{background:#123f33;color:white}
@media(max-width:900px){.qr-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.round-execution-card{grid-template-columns:1fr 1fr}}
@media(max-width:680px){.round-checks,.qr-grid{grid-template-columns:1fr}.round-card,.guard-round-card,.round-execution-card{grid-template-columns:1fr}.guard-round-context,.round-live-head{align-items:flex-start;flex-direction:column}.manual-qr>div:last-child{grid-template-columns:1fr}.qr-camera{min-height:250px}}
"""
    css_path.write_text(css, encoding="utf-8")

print("✓ Compatibilidad Rondas v2 aplicada correctamente.")
print("✓ Rutas Admin/Guardia agregadas")
print("✓ Menús agregados")
print("✓ Estilos agregados")
