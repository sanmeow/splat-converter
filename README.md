# Splat Converter

一頁式 Gaussian Splat 轉換工具。使用者選擇檔案後，轉換運算在瀏覽器本機完成，不會把檔案上傳到伺服器。

## 支援格式

- 輸入：`.ply`、`.compressed.ply`、`.spz`、`.sog`、`.splat`、`.ksplat`
- 輸出：SPZ 4、SPZ 3、PLY、Compressed PLY、SOG、GLB、CSV

## 上傳 GitHub + Vercel

1. 把這個資料夾整包上傳到 GitHub repository。
2. 到 Vercel 新增專案，選這個 repository。
3. Build command 使用 `npm run build`。
4. Output directory 使用 `dist`。
5. 部署完成後直接開網址使用。

## 本機測試

```bash
npm install
npm run dev
```

開啟終端顯示的網址，例如 `http://localhost:5173/`。

## 注意

大型場景會吃使用者本機記憶體。Vercel 只提供網頁，實際轉換不在伺服器上執行。
