const fs = require('fs');
const path = require('path');

function replaceInFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  content = content.replace(/activeOrg\?\.userRole === 'admin'/g, "(activeOrg?.userRole === 'admin' || activeOrg?.ownerId === user?.uid)");
  fs.writeFileSync(filePath, content, 'utf8');
}

replaceInFile('app/(dashboard)/projects/[id]/page.tsx');
replaceInFile('app/(dashboard)/team/page.tsx');
