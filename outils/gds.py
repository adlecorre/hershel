"""Décodeur du format de script GDS (Level-5) : u32 taille, puis paramètres typés.
0 = nouvelle commande (u16 opcode), 1 = int32, 2 = float32, 3 = chaîne (u16 longueur), 0xb/0xc = fin."""
import struct, sys
def parse_bytes(b):
    size=struct.unpack_from("<I",b,0)[0]; p=4; cmds=[]; cur=None
    while p < len(b)-1:
        t=struct.unpack_from("<H",b,p)[0]; p+=2
        if t==0:
            op=struct.unpack_from("<H",b,p)[0]; p+=2; cur=[op,[]]; cmds.append(cur)
        elif t==1: cur[1].append(struct.unpack_from("<i",b,p)[0]); p+=4
        elif t==2: cur[1].append(round(struct.unpack_from("<f",b,p)[0],3)); p+=4
        elif t in (3,): 
            n=struct.unpack_from("<H",b,p)[0]; p+=2; cur[1].append(b[p:p+n].split(b"\0")[0].decode("utf-8","replace")); p+=n
        elif t in (0xc,0xb): cmds.append([f"T{t:x}",[]])
        else: cmds.append([f"?type{t}",[]]); break
    return cmds
if __name__=="__main__":
    for c in parse_bytes(open(sys.argv[1],"rb").read())[:int(sys.argv[2]) if len(sys.argv)>2 else 999]: print(c)

parse = parse_bytes
