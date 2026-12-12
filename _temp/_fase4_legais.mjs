// Alinha Termos e Privacidade ao padrão: menu `⋯` partilhado e sem o bloco
// <style> que só falava de `.admin-table` (já não existe nestas páginas).
import { readFileSync, writeFileSync } from 'node:fs'

const ficheiros = [
  'components/admin/TermosAdminPage.jsx',
  'components/admin/PrivacyAdminPage.jsx',
]

for (const f of ficheiros) {
  let src = readFileSync(f, 'utf8')
  const antes = src

  src = src.replace(
    "import { MobileMenu } from '@/components/admin/AdminMobileList'",
    "import RowMenu from '@/components/admin/RowMenu'",
  )
  src = src.replace(
    "<MobileMenu label={isChild ? 'Acções da sub-secção' : 'Acções da secção'}>",
    '<RowMenu>',
  )
  src = src.replaceAll('</MobileMenu>', '</RowMenu>')
  src = src.replaceAll('admin-mmenu-danger', 'is-danger')
  src = src.replace(/\n\s*<style>\{`[\s\S]*?`\}<\/style>/, '')

  if (src === antes) {
    console.log(`${f}: sem alterações (padrão não encontrado)`)
    continue
  }
  writeFileSync(f, src)
  console.log(`${f}: ok`)
}
