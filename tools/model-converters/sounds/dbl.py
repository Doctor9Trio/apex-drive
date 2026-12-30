# decode each finished file, play each loop three times through its loop points, and compare the jump at the seam with ordinary neighbouring samples
import json,re,sys,os,numpy as np,subprocess
from scipy.io import wavfile
for p in('core','street','desert'):
    t=open(f'E:/chakan-map 1/chakan/sounds/{p}.js').read();d=json.loads(t[t.index('Object.assign(S, ')+17:t.rindex('); })(window)')])
    for n,q in d.items():
        if 'l' not in q: continue
        x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'out/{n}.mp3','-ac','1','-ar','48000','-f','f32le','-'],capture_output=True).stdout,np.float32)
        a=round(q['l'][0]*48000);L=round(q['l'][1]*48000);y=x[a:a+L];z=np.concatenate([y,y,y]);wavfile.write(f'dbl/{n}.wav',48000,(z*.99*32767).clip(-32767,32767).astype(np.int16))
        dd=np.abs(np.diff(z,2));s=dd[L-3:L+2].max();w=int(.02*48000);r=lambda i:np.sqrt((z[i:i+w]**2).mean())
        print(f'{n:9} seam jump {s:.4f}  usual 99% {np.percentile(dd,99):.4f} max {dd.max():.4f}  | level just before/after {20*np.log10(r(L-w)/r(L)):+.1f} dB, periodic error {np.abs(x[a:a+200]-x[a+L:a+L+200]).max():.4f}')
