from base64 import b64encode
from pathlib import Path
import shutil
import zipfile

root = Path(__file__).resolve().parent
src = root / 'nephoc'
out = root.parent / 'output'
out.mkdir(exist_ok=True)
font = b64encode((root/'fonts/RobotoMono.ttf').read_bytes()).decode('ascii')
font_css = "@font-face{font-family:'Roboto Mono';font-style:normal;font-weight:100 700;font-display:swap;src:url(data:font/ttf;base64,"+font+") format('truetype')}"
license_text = (root/'fonts/OFL.txt').read_text()
page = (src/'shell.html').read_text().replace('/*STYLE*/',font_css+'\n'+(src/'styles.css').read_text())
script = '\n'.join((src/f).read_text() for f in ['seed.js','store.js','art.js','app.js','benchmark.js','cloud.js'])
sample = (root/'examples/benchmark.json').read_text()
script = 'const benchmarkSample = '+sample+';\n'+script
page = page.replace('/*SCRIPT*/',script).replace('</head>','<script type="text/plain" id="font-license">'+license_text+'</script></head>')
# Keep old download URLs working while exposing the approved brand.
for name in ['index.html','mastery.html','nep-hoc.html']:
    (out/name).write_text(page)
with zipfile.ZipFile(out/'mastery.zip','w',zipfile.ZIP_DEFLATED) as z:
    z.writestr('index.html',page)
    for path in sorted((root/'backend').iterdir()):
        z.write(path,'work/backend/'+path.name)
        (out/path.name).write_bytes(path.read_bytes())
    z.write(root/'examples/benchmark.json','work/examples/benchmark.json')
    z.write(root/'build.py','work/build.py')
    for folder in [src,root/'fonts']:
        for path in sorted(folder.iterdir()):
            z.write(path,'work/'+folder.name+'/'+path.name)
    z.writestr('HUONG-DAN.txt','MASTERY\n\nMở index.html để ôn tập cá nhân. Dùng cùng trình duyệt và địa chỉ để tiếp tục lịch sử học. Trong Dữ liệu cá nhân, bạn có thể sao lưu và khôi phục dữ liệu của Mastery hoặc bản Nếp Học trước đây.\n\nĐể kết nối lớp, xem work/backend/HUONG-DAN-SUPABASE.md.\n\nChạy python3 work/build.py để dựng lại HTML từ mã nguồn. Roboto Mono được nhúng theo giấy phép trong work/fonts/OFL.txt.\n')
shutil.copyfile(out/'mastery.zip',out/'nep-hoc.zip')
