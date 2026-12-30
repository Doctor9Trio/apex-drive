import sys,numpy as np
from scipy.io import wavfile
for n in sys.argv[2:]: wavfile.write(f'{sys.argv[1]}/dbl/{n}.wav',48000,np.frombuffer(open(f'{sys.argv[1]}/../img/{n}.json','rb').read(),np.int16).reshape(-1,2))
