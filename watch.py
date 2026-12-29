"""Maintain an atomic private text snapshot while the local server runs."""
from pathlib import Path
import json,os,re,sys,time
store=Path(sys.argv[1])
os.umask(0o077)
skip=re.compile(r'yedek|backup|arşiv|arsiv|eski|kopya|node_modules|^\.',re.I)
prev={}
def scan():
    folder=Path((store/'folder').read_text().strip())
    if not folder.is_absolute() or not folder.is_dir():return {}
    rows={}
    for parent,dirs,files in os.walk(folder):
        dirs[:]=[d for d in dirs if not skip.search(d)]
        for name in files:
            path=Path(parent)/name
            if path.suffix.lower() not in ('.md','.txt') or skip.search(name) or path.is_symlink():continue
            try:
                s=path.stat()
                if s.st_size>3000000:continue
                key=str(path.relative_to(folder))
                stamp=(str(folder),s.st_mtime_ns,s.st_size)
                rows[key]=prev[key] if key in prev and prev[key][0]==stamp else (stamp,path.read_text())
            except (OSError,UnicodeError):continue
    return rows
first=True
while (store/'folder').exists() and os.getppid()!=1:
    rows=scan()
    if first or rows!=prev:
        tmp=store/('docs-%s.tmp'%os.getpid())
        tmp.write_text(json.dumps({k:v[1] for k,v in rows.items()},ensure_ascii=False))
        tmp.replace(store/'docs.json')
        first=False
    prev=rows
    if '--once' in sys.argv:break
    time.sleep(15)
