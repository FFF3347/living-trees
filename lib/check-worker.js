import {auditSnapshot} from './snapshot.js';
self.onmessage=({data})=>self.postMessage(auditSnapshot(data));
