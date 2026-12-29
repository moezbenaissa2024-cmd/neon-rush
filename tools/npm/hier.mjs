import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {MeshoptDecoder as MD} from 'meshoptimizer';await MD.ready;
const d=await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MD}).read('../dl/rb/mid/Female_Adult_05.mid.glb');
const h=d.getRoot().listNodes().find(n=>n.getName()=='Bip01 Head');const w=(n,l)=>{console.log(' '.repeat(l)+n.getName(),n.getWorldTranslation().map(x=>+x.toFixed(3)).join());n.listChildren().forEach(c=>w(c,l+1))};w(h,0);
console.log(d.getRoot().listExtensionsUsed().map(e=>e.extensionName), d.getRoot().listMeshes().map(m=>m.listPrimitives()[0].listSemantics().join()));
