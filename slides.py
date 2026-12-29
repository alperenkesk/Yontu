"""Read text runs or return a new PowerPoint file with approved run replacements."""
import base64, io, json, re, sys, zipfile
from xml.dom.minidom import parseString

def boxes(doc,slide,text,changes):
    changed=False
    for i,shape in enumerate(doc.getElementsByTagNameNS('*','spTree')[0].childNodes):
        if shape.localName not in ('pic','sp'):continue
        nodes=shape.getElementsByTagNameNS('*','xfrm')
        if not nodes:continue
        origin=nodes[0].getElementsByTagNameNS('*','off')
        size=nodes[0].getElementsByTagNameNS('*','ext')
        if not origin or not size:continue
        attrs=[(origin[0],'x'),(origin[0],'y'),(size[0],'cx'),(size[0],'cy')]
        key='box/'+slide+'/'+str(i)
        kind='image' if shape.localName=='pic' else 'shape'
        text[key]=kind+' '+','.join(n.getAttribute(a) for n,a in attrs)
        if not changes or key not in changes:continue
        value=changes[key]
        if not re.fullmatch(kind+r' [0-9]+,[0-9]+,[0-9]+,[0-9]+',value):raise ValueError()
        x,y,w,h=map(int,value.split()[1].split(','))
        if min(w,h)<1000 or max(x+w,y+h)>52000000:raise ValueError()
        if kind=='image':
            sw,sh=int(size[0].getAttribute('cx')),int(size[0].getAttribute('cy'))
            if abs(w*sh-h*sw)>0.005*h*sw:raise ValueError()
        for (n,a),v in zip(attrs,[x,y,w,h]):n.setAttribute(a,str(v))
        changed=True
    return changed

def convert(data, changes=None,layout=False):
    text = {}
    result = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(data)) as src, zipfile.ZipFile(result, 'w') as dst:
        if sum(info.file_size for info in src.infolist()) > 96_000_000:
            raise ValueError('Expanded document too large')
        for entry in src.infolist():
            m = re.fullmatch(r'ppt/slides/slide(\d+)\.xml', entry.filename)
            if not m and changes is None:
                continue
            raw = src.read(entry)
            if m:
                if b'<!DOCTYPE' in raw.upper() or len(raw)>6_000_000:
                    raise ValueError()
                doc = parseString(raw)
                touched = boxes(doc,m[1],text,changes) if layout and doc.getElementsByTagNameNS('*','spTree') else False
                for i, el in enumerate(doc.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/main','t')):
                    key = m[1] + '/' + str(i)
                    if not el.firstChild:
                        continue
                    text[key] = el.firstChild.data
                    if changes and key in changes:
                        el.firstChild.data = changes[key]
                        touched = True
                if touched:
                    raw = doc.toxml(encoding='UTF-8')
            if changes is not None:
                dst.writestr(entry, raw)
    if not text or (changes and set(changes)-text.keys()):
        raise ValueError()
    return json.dumps(text,ensure_ascii=False).encode() if changes is None else result.getvalue()

if __name__ == '__main__':
    request=json.load(sys.stdin)
    data=base64.b64decode(request['data'],validate=True)
    if request.get('preview'):
        import tempfile,shutil,subprocess
        from pathlib import Path
        with tempfile.TemporaryDirectory() as tmp:
            folder=Path(tmp)
            convert(data,None,True)
            source=folder/'preview.pptx'
            source.write_bytes(convert(data,request['changes'],request.get('layout',False)) if request.get('changes') else data)
            binary=shutil.which('soffice') or '/Applications/LibreOffice.app/Contents/MacOS/soffice'
            subprocess.run([binary,'-env:UserInstallation='+(folder/'profile').as_uri(),'--headless','--convert-to','pdf','--outdir',tmp,str(source)],check=True,stdout=subprocess.DEVNULL,timeout=45)
            if request.get('page'):
                page=str(int(request['page']))
                subprocess.run(['pdftoppm','-f',page,'-l',page,'-scale-to','1600','-singlefile','-png',str(folder/'preview.pdf'),str(folder/'page')],check=True,timeout=20)
                sys.stdout.buffer.write((folder/'page.png').read_bytes())
            else:sys.stdout.buffer.write((folder/'preview.pdf').read_bytes())
    else:
        sys.stdout.buffer.write(convert(data,request.get('changes'),request.get('layout',False)))
