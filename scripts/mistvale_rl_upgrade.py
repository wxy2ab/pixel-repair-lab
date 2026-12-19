"""One-off transport-only upgrade. Recheck every archived game with the native engine."""
from mistvale_rl_worker import HOME,read,save,stamp,bootstrap,Worker,contextlib
from mistvale_rl_pre import init,version
from mistvale_rl_seed import first
import hashlib,base64,os

OLD='45a439a05f92c31c920fc698b0e0b28f98649eeca19f3d41cfe912975b13b295'
NEW='698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc'

def copy_episode(src,dest):
    item=read(src/'episode.json')
    if item['meta']['revision']!=OLD:raise ValueError('Source mismatch')
    payload=(src/'observations.gz').read_bytes()
    if hashlib.sha256(b'"'+base64.b64encode(payload)+b'"').hexdigest()!=item['digest']:
        raise ValueError('Trace damaged')
    item['meta']['revision']=NEW
    dest.mkdir(parents=True,exist_ok=True)
    out=dest/'observations.gz'
    if out.exists():
        if out.read_bytes()!=payload:raise ValueError('Archive conflict')
    else:
        tmp=dest/('copy-'+str(os.getpid())+'.tmp')
        tmp.write_bytes(payload)
        tmp.replace(out)
    save(dest/'episode.json',item)

def main():
    if stamp()!=NEW:raise ValueError('Requires exact transport update')
    src,d=HOME/OLD,HOME/NEW
    aux='first-'+version()[:16]+'-numpy'
    with contextlib.closing(Worker()) as worker:
        for name,j in read(src/'ready.json')['complete']:
            copy_episode(src/name/str(j),d/name/str(j))
        bootstrap(worker,d)
        pre=init()
        if (src/pre.name/'policy.json').read_bytes()!=(pre/'policy.json').read_bytes():
            raise ValueError('Different behavior model')
        for paths in read(src/aux/'ready.json').values():
            for name in paths:
                if name.startswith(aux+'/'):copy_episode(src/name,d/name)
        first(worker,d)
        save(d/'transport.json',dict(old=OLD,new=NEW,change='Close stdin before waiting for child',replay=True))

if __name__=='__main__':main()
