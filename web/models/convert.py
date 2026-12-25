# builds SRVGGNetCompact from the official Real-ESRGAN weights, without torch
import zipfile,pickle,sys,numpy as np,onnx
from onnx import helper as h,numpy_helper as nh,TensorProto as T
src,dst=sys.argv[1:]
z=zipfile.ZipFile(src); root=[n for n in z.namelist() if n.endswith('data.pkl')][0][:-8]
class U(pickle.Unpickler):
    def persistent_load(s,p): return (p[1],p[2])
    def find_class(s,m,n):
        if n=='_rebuild_tensor_v2': return lambda st,off,size,stride,*a:(st,off,size)
        if n=='OrderedDict':
            import collections; return collections.OrderedDict
        if m=='torch' and n.endswith('Storage'): return n
        raise Exception((m,n))
d=U(z.open(root+'data.pkl')).load(); d=d.get('params_ema') or d.get('params') or d
def arr(v):
    (st,key),off,size=v; dt={'FloatStorage':np.float32,'HalfStorage':np.float16}[st]
    a=np.frombuffer(z.read(root+'data/'+str(key)),dt); n=int(np.prod(size)); return a[off:off+n].reshape(size).astype(np.float32)
w={k:arr(v) for k,v in d.items()}
idx=sorted({int(k.split('.')[1]) for k in w}); print(len(idx),{k:v.shape for k,v in list(w.items())[:4]})
nodes=[];ini=[];x='x'
for i in idx:
    a=w[f'body.{i}.weight']
    if a.ndim==4:
        ini+= [nh.from_array(a,f'w{i}'),nh.from_array(w[f'body.{i}.bias'],f'b{i}')]
        nodes.append(h.make_node('Conv',[x,f'w{i}',f'b{i}'],[f'o{i}'],pads=[1]*4,kernel_shape=[3,3]))
    else:
        ini.append(nh.from_array(a.reshape(-1,1,1),f's{i}')); nodes.append(h.make_node('PRelu',[x,f's{i}'],[f'o{i}']))
    x=f'o{i}'
nodes.append(h.make_node('DepthToSpace',[x],['up'],blocksize=4,mode='CRD'))
ini.append(nh.from_array(np.array([1,1,4,4],np.float32),'sc'))
nodes.append(h.make_node('Resize',['x','','sc'],['base'],mode='nearest',coordinate_transformation_mode='asymmetric',nearest_mode='floor'))
nodes.append(h.make_node('Add',['up','base'],['y']))
g=h.make_graph(nodes,'realesr',[h.make_tensor_value_info('x',T.FLOAT,[1,3,'h','w'])],[h.make_tensor_value_info('y',T.FLOAT,[1,3,'H','W'])],ini)
m=h.make_model(g,opset_imports=[h.make_opsetid('',17)],ir_version=9); onnx.checker.check_model(m); onnx.save(m,dst)
