from base64 import b64encode
from pathlib import Path
import zipfile

root = Path(__file__).resolve().parent
src = root / 'nephoc'
out = root.parent / 'output'
out.mkdir(exist_ok=True)


def font_face(family, name, weight):
    path = root / 'fonts' / name
    data = b64encode(path.read_bytes()).decode('ascii')
    ext = path.suffix[1:]
    fmt = 'truetype' if ext == 'ttf' else ext
    return (f"@font-face{{font-family:'{family}';font-style:normal;font-weight:{weight};"
            f"font-display:swap;src:url(data:font/{ext};base64,{data}) format('{fmt}')}}")


font_css = '\n'.join([
    font_face('Bricolage Grotesque', 'BricolageGrotesque.woff2', '200 800'),
    font_face('Fraunces', 'Fraunces.woff2', '680'),
    font_face('Roboto Mono', 'RobotoMono.ttf', '100 700'),
])
license_text = '\n\n'.join(path.read_text() for path in sorted((root/'fonts').glob('OFL*.txt')))
icon = 'data:image/svg+xml;base64,' + b64encode((src/'mastery.svg').read_bytes()).decode('ascii')
page = (src/'shell.html').read_text().replace('/*ICON*/', icon)
page = page.replace('/*STYLE*/', font_css+'\n'+(src/'styles.css').read_text())
script = '\n'.join((src/f).read_text() for f in ['questions.js','art.js','app.js','benchmark.js','cloud.js'])
page = page.replace('/*SCRIPT*/',script).replace('</head>','<script type="text/plain" id="font-license">'+license_text+'</script></head>')
for name in ['index.html','mastery.html']:
    (out/name).write_text(page)
with zipfile.ZipFile(out/'mastery.zip','w',zipfile.ZIP_DEFLATED) as z:
    z.writestr('index.html',page)
    for path in sorted((root/'backend').iterdir()):
        z.write(path,'work/backend/'+path.name)
        (out/path.name).write_bytes(path.read_bytes())
    z.write(root/'build.py','work/build.py')
    for folder in [src,root/'fonts']:
        for path in sorted(folder.iterdir()):
            z.write(path,'work/'+folder.name+'/'+path.name)
