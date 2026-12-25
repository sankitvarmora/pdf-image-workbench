# stores weights as int8 (per output channel) or float16; the runtime unpacks them when it loads the model
import onnx,sys,numpy as np
from onnx import helper as h,numpy_helper as nh,TensorProto as T
src,dst,kind=sys.argv[1:]
m=onnx.load(src);g=m.graph;keep=[];pre=[]
for t in g.initializer:
    a=nh.to_array(t)
    if a.dtype!=np.float32 or a.size<256: keep.append(t);continue
    q=t.name+'_q'
    if kind=='int8' and a.ndim==4:
        s=np.abs(a).reshape(a.shape[0],-1).max(1);s=np.where(s==0,1,s)/127
        keep+=[nh.from_array(np.round(a/s[:,None,None,None]).clip(-127,127).astype('i1'),q),nh.from_array(s.astype('f'),q+'s'),nh.from_array(np.zeros(len(s),'i1'),q+'z')]
        pre.append(h.make_node('DequantizeLinear',[q,q+'s',q+'z'],[t.name],axis=0))
    else:
        keep.append(nh.from_array(a.astype('f2'),q));pre.append(h.make_node('Cast',[q],[t.name],to=T.FLOAT))
del g.initializer[:];g.initializer.extend(keep)
names={t.name for t in keep}|{n.output[0] for n in pre}
inp=[i for i in g.input if i.name not in names];del g.input[:];g.input.extend(inp)
nodes=list(g.node);del g.node[:];g.node.extend(pre+nodes)
if m.opset_import[0].version<13: m.opset_import[0].version=max(m.opset_import[0].version,13)
onnx.checker.check_model(m);onnx.save(m,dst)
