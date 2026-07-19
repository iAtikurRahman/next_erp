const fs = require('fs');
const path = require('path');

const moduleDir = 'd:\\Badhon_Byte\\sorna_erp\\src\\app\\module';

function getFilesRecursively(dir) {
  const results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      results.push(...getFilesRecursively(filePath));
    } else if (file === 'page.js') {
      results.push(filePath);
    }
  });
  return results;
}

const files = getFilesRecursively(moduleDir);
let updated = 0;
let skipped = 0;

files.forEach(filePath => {
  // Skip dynamic route pages (detail pages with [param] in path)
  if (filePath.includes('[')) {
    console.log(`SKIP (dynamic route): ${filePath}`);
    skipped++;
    return;
  }

  let content = fs.readFileSync(filePath, 'utf8');

  // Skip if already has sessionStorage fix
  if (content.includes('sessionStorage.getItem(') && content.includes('_page"')) {
    console.log(`SKIP (already fixed): ${filePath}`);
    skipped++;
    return;
  }

  // Skip if doesn't have currentPage useState(1)
  if (!content.includes('const [currentPage, setCurrentPage] = useState(1);')) {
    console.log(`SKIP (no simple pagination): ${filePath}`);
    skipped++;
    return;
  }

  // Generate key from path
  const relativePath = filePath
    .replace(moduleDir + '\\', '')
    .replace('\\page.js', '')
    .replace(/\\/g, '_');
  const key = relativePath + '_page';

  console.log(`Processing: ${filePath}`);
  console.log(`  Key: ${key}`);

  // Replace useState(1) with lazy init from sessionStorage
  const lazyInit = `useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("${key}") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("${key}");
        return saved;
      }
    }
    return 1;
  })`;

  content = content.replace(
    'const [currentPage, setCurrentPage] = useState(1);',
    `const [currentPage, setCurrentPage] = ${lazyInit};`
  );

  // Add sessionStorage.setItem in handlePageChange (before setCurrentPage)
  content = content.replace(
    /const handlePageChange = \(page\) => \{\n(\s+)setCurrentPage\(page\);/,
    `const handlePageChange = (page) => {\n$1sessionStorage.setItem("${key}", page);\n$1setCurrentPage(page);`
  );

  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`  -> Updated successfully`);
  updated++;
});

console.log(`\nDone. Updated: ${updated}, Skipped: ${skipped}`);
