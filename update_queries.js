const fs = require('fs');
const path = require('path');

function processFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  
  // Replace query(collection(db, '...'), where('projectId', '==', projectId)
  // with query(collection(db, '...'), where('organizationId', '==', activeOrg.id), where('projectId', '==', projectId)
  
  const regex = /query\(collection\(db,\s*'([^']+)'\),\s*where\('projectId',\s*'==',\s*projectId\)/g;
  content = content.replace(regex, "query(collection(db, '$1'), where('organizationId', '==', activeOrg.id), where('projectId', '==', projectId)");
  
  fs.writeFileSync(filePath, content, 'utf8');
}

processFile('app/(dashboard)/projects/[id]/page.tsx');
