// ZIP store mode: the poster is already compressed. The caller supplies fixed, flat filenames.
const encoder = new TextEncoder()
const crcTable = Array.from({length:256},(_,n)=>{
  for(let i=0;i<8;i++) n=(n&1)?0xedb88320^(n>>>1):n>>>1
  return n
})
function crc32(bytes:Uint8Array) {
  let n=-1
  for(const b of bytes) n=(n>>>8)^crcTable[(n^b)&255]
  return (n^-1)>>>0
}
export async function archive(files: Record<string,Blob|string>) {
  const entries:BlobPart[]=[],directory:BlobPart[]=[]
  let offset=0, length=0
  for(const [name,value] of Object.entries(files)) {
    if(!name || /[\\/:\0]/.test(name) || name==='..') throw Error('文件名无效')
    const path=encoder.encode(name)
    const bytes=typeof value==='string'?encoder.encode(value):new Uint8Array(await value.arrayBuffer())
    const header=new DataView(new ArrayBuffer(30))
    header.setUint32(0,0x04034b50,true);header.setUint16(4,20,true);header.setUint16(6,0x800,true)
    header.setUint16(12,0x21,true);header.setUint32(14,crc32(bytes),true)
    header.setUint32(18,bytes.length,true);header.setUint32(22,bytes.length,true);header.setUint16(26,path.length,true)
    entries.push(header.buffer,path,bytes)
    const central=new DataView(new ArrayBuffer(46))
    central.setUint32(0,0x02014b50,true);central.setUint16(4,20,true)
    new Uint8Array(central.buffer,6,26).set(new Uint8Array(header.buffer,4))
    central.setUint32(42,offset,true)
    directory.push(central.buffer,path)
    length+=46+path.length;offset+=30+path.length+bytes.length
  }
  const end=new DataView(new ArrayBuffer(22))
  end.setUint32(0,0x06054b50,true)
  for (const at of [8,10]) end.setUint16(at, Object.keys(files).length,true)
  end.setUint32(12,length,true);end.setUint32(16,offset,true)
  return new Blob([...entries,...directory,end.buffer],{type:'application/zip'})
}
