export default {
  '*.{js,mjs,cjs,ts,vue}': ['eslint --max-warnings=0', 'prettier --check'],
  '*.{css,vue}': ['stylelint --max-warnings=0'],
  '*.{css,json,yaml,yml}': ['prettier --check'],
}
