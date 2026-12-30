import gzip,json,struct,numpy as np
P='/tmp/pk/x/ara3d-data-1.4.0/package/assets/'
def pack(f):
    d=gzip.decompress(open(P+f,'rb').read()); n=struct.unpack('<I',d[4:8])[0]; h=json.loads(d[8:8+n]); o=8+n
    T={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Int16Array':'<i2','Uint16Array':'<u2','Int32Array':'<i4','Int8Array':'i1'}
    A={}
    for a in h['arrays']: A[a['name']]=np.frombuffer(d,T[a['type']],a['length'],o+a['offset'])
    return h['meta'],A
