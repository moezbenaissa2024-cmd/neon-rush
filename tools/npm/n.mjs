import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
const d=await new NodeIO().registerExtensions(ALL_EXTENSIONS).read('../dl/kay/models/rally_exotic_navalha.glb');
for(const n of d.getRoot().listNodes())console.log(n.getName(),n.getParentNode?.()?.getName(),n.getWorldTranslation().map(x=>+x.toFixed(2)).join(),n.getMesh()?.listPrimitives().map(p=>p.listSemantics().join('/')).join(' ; '))
