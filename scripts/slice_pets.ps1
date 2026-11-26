Add-Type -AssemblyName System.Drawing

$outDir = "C:\Users\Pedro\Downloads\jogo\public\assets\sprites\pets"
if (-not (Test-Path $outDir)) {
  New-Item -ItemType Directory -Path $outDir -Force | Out-Null
}

$code = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class PetSlicer {
    private static bool IsBgColor(byte r, byte g, byte b, byte bgR, byte bgG, byte bgB) {
        int dr = r - bgR;
        int dg = g - bgG;
        int db = b - bgB;
        int distSq = dr * dr + dg * dg + db * db;
        if (distSq < 68 * 68) return true;
        // Bright cyan chroma check (never hits warm fur, dark brown outline, pink, gold, or pastel blue inside outlines)
        if ((b - r) > 75 && (g - r) > 55 && b > 155 && r < 115) return true;
        return false;
    }

    public static void ProcessCell(Bitmap src, Rectangle cropRect, string outPath, int targetSize) {
        int w = cropRect.Width;
        int h = cropRect.Height;
        using (Bitmap cell = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
            using (Graphics g = Graphics.FromImage(cell)) {
                g.DrawImage(src, new Rectangle(0, 0, w, h), cropRect, GraphicsUnit.Pixel);
            }

            BitmapData data = cell.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
            byte[] buf = new byte[w * h * 4];
            Marshal.Copy(data.Scan0, buf, 0, buf.Length);

            // Sample corner background color
            int bgR = 0, bgG = 0, bgB = 0;
            int[,] corners = new int[,] { {2,2}, {w-3,2}, {2,h-3}, {w-3,h-3} };
            for (int i = 0; i < 4; i++) {
                int idx = (corners[i,1] * w + corners[i,0]) * 4;
                bgB += buf[idx];
                bgG += buf[idx + 1];
                bgR += buf[idx + 2];
            }
            byte cR = (byte)(bgR / 4);
            byte cG = (byte)(bgG / 4);
            byte cB = (byte)(bgB / 4);

            bool[] isBg = new bool[w * h];
            Queue<int> q = new Queue<int>();

            Action<int, int> tryEnqueue = (x, y) => {
                if (x < 0 || x >= w || y < 0 || y >= h) return;
                int p = y * w + x;
                if (isBg[p]) return;
                int idx = p * 4;
                if (IsBgColor(buf[idx + 2], buf[idx + 1], buf[idx], cR, cG, cB)) {
                    isBg[p] = true;
                    q.Enqueue(p);
                }
            };

            for (int x = 0; x < w; x++) {
                tryEnqueue(x, 0);
                tryEnqueue(x, h - 1);
            }
            for (int y = 0; y < h; y++) {
                tryEnqueue(0, y);
                tryEnqueue(w - 1, y);
            }

            while (q.Count > 0) {
                int p = q.Dequeue();
                int x = p % w;
                int y = p / w;
                tryEnqueue(x + 1, y);
                tryEnqueue(x - 1, y);
                tryEnqueue(x, y + 1);
                tryEnqueue(x, y - 1);
            }

            // Clear background pixels & enclosed bright-cyan interior pockets (e.g. between ear and body)
            for (int p = 0; p < w * h; p++) {
                int idx = p * 4;
                byte b = buf[idx];
                byte g = buf[idx + 1];
                byte r = buf[idx + 2];
                bool enclosedCyan = (b - r) > 85 && (g - r) > 65 && b > 170 && r < 95;
                if (isBg[p] || enclosedCyan) {
                    isBg[p] = true;
                    buf[idx] = 0;
                    buf[idx + 1] = 0;
                    buf[idx + 2] = 0;
                    buf[idx + 3] = 0;
                }
            }

            // Fringe despill & alpha feathering for pixels bordering transparent background
            for (int y = 1; y < h - 1; y++) {
                for (int x = 1; x < w - 1; x++) {
                    int p = y * w + x;
                    if (isBg[p]) continue;
                    bool nearBg = isBg[p - 1] || isBg[p + 1] || isBg[p - w] || isBg[p + w];
                    if (!nearBg) continue;
                    int idx = p * 4;
                    byte b = buf[idx];
                    byte g = buf[idx + 1];
                    byte r = buf[idx + 2];
                    int cyanExcess = Math.Min(b - r, g - r);
                    if (cyanExcess > 32) {
                        // Semi-transparent edge anti-aliased against cyan -> strip cyan spill
                        double keep = Math.Max(0.0, Math.Min(1.0, 1.0 - (cyanExcess - 20) / 140.0));
                        buf[idx + 3] = (byte)(255 * keep);
                        // Clamp B and G closer to R so outline stays warm brown instead of cyan-tinted
                        buf[idx] = (byte)Math.Min((int)b, (int)r + 18);
                        buf[idx + 1] = (byte)Math.Min((int)g, (int)r + 18);
                    }
                }
            }

            Marshal.Copy(buf, 0, data.Scan0, buf.Length);

            int minX = w, minY = h, maxX = -1, maxY = -1;
            for (int y = 0; y < h; y++) {
                for (int x = 0; x < w; x++) {
                    int idx = (y * w + x) * 4;
                    if (buf[idx + 3] > 28) {
                        if (x < minX) minX = x;
                        if (x > maxX) maxX = x;
                        if (y < minY) minY = y;
                        if (y > maxY) maxY = y;
                    }
                }
            }
            cell.UnlockBits(data);

            if (maxX <= minX || maxY <= minY) {
                throw new Exception("Empty crop for " + outPath);
            }

            int bw = maxX - minX + 1;
            int bh = maxY - minY + 1;
            int pad = (int)(Math.Max(bw, bh) * 0.04);
            int sx = Math.Max(0, minX - pad);
            int sy = Math.Max(0, minY - pad);
            int sw = Math.Min(w - sx, bw + pad * 2);
            int sh = Math.Min(h - sy, bh + pad * 2);

            using (Bitmap outBmp = new Bitmap(targetSize, targetSize, PixelFormat.Format32bppArgb)) {
                using (Graphics og = Graphics.FromImage(outBmp)) {
                    og.Clear(Color.Transparent);
                    og.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    og.SmoothingMode = SmoothingMode.HighQuality;
                    og.PixelOffsetMode = PixelOffsetMode.HighQuality;

                    int inner = targetSize - 12;
                    double scale = Math.Min((double)inner / sw, (double)inner / sh);
                    int dw = Math.Max(1, (int)Math.Round(sw * scale));
                    int dh = Math.Max(1, (int)Math.Round(sh * scale));
                    int dx = (targetSize - dw) / 2;
                    int dy = targetSize - 6 - dh; // bottom-aligned gently for consistent standing anchor
                    og.DrawImage(cell, new Rectangle(dx, dy, dw, dh), new Rectangle(sx, sy, sw, sh), GraphicsUnit.Pixel);
                }
                outBmp.Save(outPath, ImageFormat.Png);
            }
        }
    }
}
"@

Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing

$claraSrc = "C:\Users\MG_Slot06\.gemini\antigravity-cli\brain\bc496ae3-e0a2-420c-91f9-5ec35d2c51a4\raw_clara_1795708687076.jpg"
$sheetSrc = "C:\Users\MG_Slot06\.gemini\antigravity-cli\brain\bc496ae3-e0a2-420c-91f9-5ec35d2c51a4\raw_pets_sheet_clean_1795708696705.jpg"

$bmpClara = [System.Drawing.Bitmap]::FromFile($claraSrc)
try {
    [PetSlicer]::ProcessCell($bmpClara, (New-Object System.Drawing.Rectangle(0, 0, $bmpClara.Width, $bmpClara.Height)), "$outDir\pet_clara.png", 192)
    Write-Host "Saved pet_clara.png"
} finally {
    $bmpClara.Dispose()
}

$bmpSheet = [System.Drawing.Bitmap]::FromFile($sheetSrc)
try {
    $cols = 3
    $rows = 2
    $cw = [int]($bmpSheet.Width / $cols)
    $ch = [int]($bmpSheet.Height / $rows)
    $names = @(
        "pet_mochi", "pet_algodao", "pet_biscoito",
        "pet_fuba", "pet_luna", "pet_pudim"
    )
    for ($r = 0; $r -lt $rows; $r++) {
        for ($c = 0; $c -lt $cols; $c++) {
            $idx = $r * $cols + $c
            $rect = New-Object System.Drawing.Rectangle(($c * $cw), ($r * $ch), $cw, $ch)
            $outPath = "$outDir\$($names[$idx]).png"
            [PetSlicer]::ProcessCell($bmpSheet, $rect, $outPath, 192)
            Write-Host "Saved $($names[$idx]).png"
        }
    }
} finally {
    $bmpSheet.Dispose()
}
