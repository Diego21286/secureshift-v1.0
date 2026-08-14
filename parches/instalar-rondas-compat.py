#!/usr/bin/env python3
from pathlib import Path
import sys

ROOT = Path.cwd()

required = [
    ROOT / "frontend/src/App.jsx",
    ROOT / "frontend/src/components/AppShell.jsx",
    ROOT / "frontend/src/styles/index.css",
]

missing = [str(p) for p in required if not p.exists()]
if missing:
    print("ERROR: ejecutá este script desde la raíz de SecureShift.")
    print("No se encontraron:")
    for p in missing:
        print(" -", p)
    sys.exit(1)

def backup(path):
    bak = path.with_suffix(path.suffix + ".bak-rondas")
    if not bak.exists():
        bak.write_text(path.read_text(encoding="utf-8"), encoding="utf-8")

# App.jsx
app_path = ROOT / "frontend/src/App.jsx"
backup(app_path)
app = app_path.read_text(encoding="utf-8")

if "import Rondas from './pages/Rondas';" not in app:
    anchor = "import GuardiaNovedades from './pages/GuardiaNovedades';"
    if anchor not in app:
        print("ERROR: no encontré el import de GuardiaNovedades en App.jsx")
        sys.exit(1)
    app = app.replace(
        anchor,
        anchor + "\nimport Rondas from './pages/Rondas';\nimport GuardiaRondas from './pages/GuardiaRondas';"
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
    anchor = '      <Route\n        path="/admin/novedades"'
    pos = app.find(anchor)
    if pos == -1:
        print("ERROR: no encontré la ruta /admin/novedades para insertar Rondas.")
        sys.exit(1)
    app = app[:pos] + admin_route + app[pos:]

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
    anchor = '      <Route\n        path="/guardia/novedades"'
    pos = app.find(anchor)
    if pos == -1:
        print("ERROR: no encontré la ruta /guardia/novedades para insertar Rondas.")
        sys.exit(1)
    app = app[:pos] + guard_route + app[pos:]

app_path.write_text(app, encoding="utf-8")

# AppShell.jsx
shell_path = ROOT / "frontend/src/components/AppShell.jsx"
backup(shell_path)
shell = shell_path.read_text(encoding="utf-8")

if 'to="/admin/rondas"' not in shell:
    anchor = '          <NavLink to="/admin/asignaciones">Asignaciones</NavLink>'
    if anchor not in shell:
        print("ERROR: no encontré Asignaciones en AppShell.jsx")
        sys.exit(1)
    shell = shell.replace(
        anchor,
        anchor + '\n          <NavLink to="/admin/rondas">Rondas</NavLink>'
    )

if 'to="/guardia/rondas"' not in shell:
    anchor = '          <NavLink to="/guardia">Mi servicio</NavLink>'
    if anchor not in shell:
        print("ERROR: no encontré Mi servicio en AppShell.jsx")
        sys.exit(1)
    shell = shell.replace(
        anchor,
        anchor + '\n          <NavLink to="/guardia/rondas">Rondas</NavLink>'
    )

shell_path.write_text(shell, encoding="utf-8")

# styles/index.css
css_path = ROOT / "frontend/src/styles/index.css"
backup(css_path)
css = css_path.read_text(encoding="utf-8")

CSS_BLOCK = '/* Rondas y puntos QR */\n.round-checks {\n  display: grid;\n  grid-template-columns: 1fr 1fr;\n  gap: .75rem;\n  margin: 1rem 0;\n}\n\n.round-list,\n.round-execution-list,\n.guard-round-list,\n.guard-round-points,\n.round-detail-points {\n  display: grid;\n  gap: .75rem;\n}\n\n.round-card,\n.round-execution-card,\n.guard-round-card {\n  border: 1px solid #ebe5de;\n  border-radius: 16px;\n  padding: 1rem;\n  display: grid;\n  align-items: center;\n  gap: 1rem;\n}\n\n.round-card {\n  grid-template-columns: minmax(0, 1fr) auto;\n}\n\n.round-card.selected {\n  border-color: #123f33;\n  box-shadow: 0 0 0 2px rgba(18,63,51,.07);\n}\n\n.round-card > div:first-child,\n.guard-round-card > div:first-child {\n  display: grid;\n  gap: .25rem;\n}\n\n.round-card-title,\n.round-card-actions,\n.qr-card-actions {\n  display: flex;\n  align-items: center;\n  gap: .5rem;\n  flex-wrap: wrap;\n}\n\n.round-card span,\n.round-card small,\n.guard-round-card span,\n.guard-round-card small {\n  color: #74807c;\n}\n\n.round-point-description {\n  margin: 1rem 0;\n}\n\n.qr-grid {\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  gap: 1rem;\n  margin-top: 1rem;\n}\n\n.qr-card {\n  position: relative;\n  border: 1px solid #ebe5de;\n  border-radius: 18px;\n  padding: 1rem;\n  display: grid;\n  gap: .55rem;\n  align-content: start;\n}\n\n.qr-card img {\n  width: min(220px, 100%);\n  aspect-ratio: 1;\n  object-fit: contain;\n  justify-self: center;\n}\n\n.qr-card > span,\n.qr-card > small {\n  color: #74807c;\n}\n\n.qr-order {\n  position: absolute;\n  top: 10px;\n  left: 10px;\n  width: 32px;\n  height: 32px;\n  display: grid;\n  place-items: center;\n  border-radius: 10px;\n  background: #123f33;\n  color: white;\n  font-weight: 900;\n}\n\n.round-execution-card {\n  grid-template-columns: minmax(0,1fr) auto auto auto;\n}\n\n.round-execution-card > div:first-child {\n  display: grid;\n  gap: .2rem;\n}\n\n.round-execution-card span,\n.round-execution-card small {\n  color: #74807c;\n}\n\n.round-progress {\n  display: grid;\n  justify-items: center;\n}\n\n.round-progress strong {\n  font-size: 1.3rem;\n  color: #123f33;\n}\n\n.round-status-completada {\n  background: #dfeee8;\n  color: #123f33;\n}\n\n.round-status-en_curso {\n  background: #fff0d8;\n  color: #825012;\n}\n\n.round-status-cancelada {\n  background: #eee9e4;\n  color: #6d625a;\n}\n\n.round-detail-points article {\n  display: grid;\n  grid-template-columns: auto minmax(0,1fr) auto;\n  align-items: center;\n  gap: .8rem;\n  border-bottom: 1px solid #eee9e3;\n  padding: .8rem 0;\n}\n\n.round-point-state {\n  width: 36px;\n  height: 36px;\n  display: grid;\n  place-items: center;\n  border-radius: 12px;\n  background: #eee9e4;\n  color: #6d625a;\n  font-weight: 900;\n}\n\n.round-point-state.done {\n  background: #123f33;\n  color: white;\n}\n\n.round-detail-points article > div {\n  display: grid;\n  gap: .15rem;\n}\n\n.round-detail-points small {\n  color: #74807c;\n}\n\n.guard-round-context {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  gap: 1rem;\n}\n\n.guard-round-context p {\n  color: #74807c;\n  margin-bottom: 0;\n}\n\n.guard-round-card {\n  grid-template-columns: minmax(0,1fr) auto;\n}\n\n.round-live-head {\n  display: flex;\n  justify-content: space-between;\n  gap: 1rem;\n  align-items: center;\n}\n\n.round-live-head p {\n  color: #74807c;\n  margin-bottom: 0;\n}\n\n.round-live-head > strong {\n  font-size: 1.8rem;\n  color: #123f33;\n}\n\n.round-progress-bar {\n  height: 12px;\n  background: #ece8e2;\n  border-radius: 999px;\n  overflow: hidden;\n  margin: 1rem 0;\n}\n\n.round-progress-bar span {\n  display: block;\n  height: 100%;\n  background: #123f33;\n  border-radius: inherit;\n  transition: width .25s ease;\n}\n\n.next-round-point {\n  background: #f8f4ed;\n  border-radius: 14px;\n  padding: 1rem;\n  display: grid;\n  gap: .2rem;\n}\n\n.next-round-point span,\n.next-round-point small {\n  color: #74807c;\n}\n\n.qr-camera {\n  min-height: 330px;\n  background: #17231f;\n  border-radius: 18px;\n  overflow: hidden;\n  position: relative;\n  display: grid;\n  place-items: center;\n}\n\n.qr-camera video {\n  width: 100%;\n  max-height: 520px;\n  display: none;\n  object-fit: cover;\n}\n\n.qr-camera.active video {\n  display: block;\n}\n\n.qr-camera canvas {\n  display: none;\n}\n\n.qr-camera-placeholder {\n  color: white;\n  display: grid;\n  gap: .3rem;\n  text-align: center;\n  padding: 2rem;\n}\n\n.qr-camera-placeholder span {\n  color: #becac5;\n}\n\n.manual-qr {\n  margin-top: 1rem;\n  padding-top: 1rem;\n  border-top: 1px solid #eee9e3;\n}\n\n.manual-qr p {\n  color: #74807c;\n}\n\n.manual-qr > div:last-child {\n  display: grid;\n  grid-template-columns: minmax(0,1fr) auto;\n  gap: .6rem;\n}\n\n.guard-round-point {\n  display: grid;\n  grid-template-columns: auto minmax(0,1fr) auto;\n  align-items: center;\n  gap: .8rem;\n  border: 1px solid #ebe5de;\n  border-radius: 14px;\n  padding: .85rem;\n}\n\n.guard-round-point > span:first-child {\n  width: 38px;\n  height: 38px;\n  display: grid;\n  place-items: center;\n  background: #eee9e4;\n  border-radius: 12px;\n  font-weight: 900;\n}\n\n.guard-round-point.done {\n  border-color: #cadfd6;\n  background: #f7fbf9;\n}\n\n.guard-round-point.done > span:first-child {\n  background: #123f33;\n  color: white;\n}\n\n.guard-round-point > div {\n  display: grid;\n  gap: .15rem;\n}\n\n.guard-round-point small {\n  color: #74807c;\n}\n\n@media (max-width: 900px) {\n  .qr-grid {\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n  }\n\n  .round-execution-card {\n    grid-template-columns: 1fr 1fr;\n  }\n}\n\n@media (max-width: 680px) {\n  .round-checks,\n  .qr-grid {\n    grid-template-columns: 1fr;\n  }\n\n  .round-card,\n  .guard-round-card,\n  .round-execution-card {\n    grid-template-columns: 1fr;\n  }\n\n  .guard-round-context,\n  .round-live-head {\n    align-items: flex-start;\n    flex-direction: column;\n  }\n\n  .manual-qr > div:last-child {\n    grid-template-columns: 1fr;\n  }\n\n  .qr-camera {\n    min-height: 250px;\n  }\n}\n'

if "/* Rondas y puntos QR */" not in css:
    css = css.rstrip() + "\n\n" + CSS_BLOCK.strip() + "\n"
    css_path.write_text(css, encoding="utf-8")

print("Compatibilidad frontend de Rondas aplicada correctamente.")
print("Se agregaron rutas, menú y estilos sin reemplazar tus archivos completos.")
