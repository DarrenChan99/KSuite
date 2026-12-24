import sys,time,pickle,numpy as np
from OCP.STEPCAFControl import STEPCAFControl_Reader
from OCP.TDocStd import TDocStd_Document
from OCP.TCollection import TCollection_ExtendedString
from OCP.XCAFDoc import XCAFDoc_DocumentTool as DT, XCAFDoc_ShapeTool as ST, XCAFDoc_ColorType as CT
from OCP.TDF import TDF_Label, TDF_Tool
from OCP.collections import Sequence_TDF_Label as TDF_LabelSequence
from OCP.TDataStd import TDataStd_Name
from OCP.Quantity import Quantity_Color
from OCP.TopLoc import TopLoc_Location
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_FACE, TopAbs_SOLID, TopAbs_REVERSED
from OCP.TopoDS import TopoDS
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.BRep import BRep_Tool
from OCP.TCollection import TCollection_AsciiString
t=time.time()
def log(*a): print(round(time.time()-t),*a,flush=True)
doc=TDocStd_Document(TCollection_ExtendedString("x")); r=STEPCAFControl_Reader(); r.SetColorMode(True); r.SetNameMode(True); r.SetLayerMode(False)
log('read',r.ReadFile(sys.argv[1])); log('transfer',r.Transfer(doc))
st=DT.ShapeTool_s(doc.Main()); ct=DT.ColorTool_s(doc.Main())
def name(l):
    n=TDataStd_Name()
    return n.Get().ToExtString() if l.FindAttribute(TDataStd_Name.GetID_s(),n) else ''
def ent(l):
    a=TCollection_AsciiString(); TDF_Tool.Entry_s(l,a); return a.ToCString()
def mat(loc):
    x=loc.Transformation(); return np.array([[x.Value(i,j) for j in range(1,5)] for i in range(1,4)]+[[0,0,0,1]],float)
def col(l=None,s=None):
    c=Quantity_Color()
    for k in (CT.XCAFDoc_ColorSurf,CT.XCAFDoc_ColorGen):
        if (ct.GetColor_s(l,k,c) if l is not None else ct.GetColor(s,k,c)): return (c.Red(),c.Green(),c.Blue())
defs={}; inst=[]
def mesh(l):
    e=ent(l)
    if e in defs: return e
    sh=ST.GetShape_s(l); base=col(l=l); BRepMesh_IncrementalMesh(sh,0.6,False,0.6,True)
    groups={}
    solids=[]; ex=TopExp_Explorer(sh,TopAbs_SOLID)
    while ex.More(): k=ex.Current(); solids.append(k.Located(k.Location())); ex.Next()
    for so in solids or [sh]:
        sc=col(s=so) or base; fx=TopExp_Explorer(so,TopAbs_FACE)
        while fx.More():
            f=TopoDS.Face(fx.Current()); fx.Next(); L=TopLoc_Location(); tr=BRep_Tool.Triangulation_s(f,L)
            if tr is None: continue
            M=mat(L); V=np.array([tr.Node(i).Coord() for i in range(1,tr.NbNodes()+1)]); V=V@M[:3,:3].T+M[:3,3]
            T=np.array([tr.Triangle(i).Get() for i in range(1,tr.NbTriangles()+1)])-1
            if f.Orientation()==TopAbs_REVERSED: T=T[:,::-1]
            groups.setdefault(col(s=f) or sc,[]).append((V,T))
    out=[]
    for c,g in groups.items():
        o=0;vs=[];ts=[]
        for V,T in g: vs.append(V);ts.append(T+o);o+=len(V)
        out.append((c,np.concatenate(vs).astype('f4'),np.concatenate(ts).astype('i4')))
    defs[e]=dict(name=name(l),color=base,parts=out); return e
def walk(l,M,path,c):
    d=TDF_Label(); ref=l
    if ST.IsReference_s(l): ST.GetReferredShape_s(l,d); ref=d; M=M@mat(ST.GetLocation_s(l)); c=c or col(l=l)
    p=path+[name(l) or name(ref)]
    if ST.IsAssembly_s(ref):
        q=TDF_LabelSequence(); ST.GetComponents_s(ref,q,False); c=c or col(l=ref)
        for i in range(1,q.Length()+1): walk(q.Value(i),M,p,c)
    else:
        try: inst.append((p+[name(ref)],M,mesh(ref),c))
        except Exception as e: log('fail',p,e)
q=TDF_LabelSequence(); st.GetFreeShapes(q)
for i in range(1,q.Length()+1): walk(q.Value(i),np.eye(4),[],None)
log('inst',len(inst),'defs',len(defs),'tris',sum(sum(len(x[2]) for x in defs[e]['parts']) for _,_,e,_ in inst))
pickle.dump((defs,inst),open(sys.argv[2],'wb'))
