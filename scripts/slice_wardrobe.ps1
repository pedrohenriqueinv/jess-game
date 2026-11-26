Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = 'Stop'

$ArtifactDir = 'C:\Users\MG_Slot02\.gemini\antigravity-cli\brain\5c1e07dc-7fdf-43ac-a992-9161a2905f65'
$OutDir = 'C:\Users\Pedro\Downloads\jogo\public\assets\sprites\wardrobe_gen'
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

# Locate latest generated sheet per prefix
function Find-Sheet([string]$prefix) {
  $file = Get-ChildItem -Path $ArtifactDir -Filter "${prefix}_*.jpg" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if (-not $file) { throw "Missing sheet for prefix: $prefix" }
  return $file.FullName
}

$Sheets = @(
  @{
    Path = (Find-Sheet 'sheet_hats_a')
    Items = @(
      @{ Out = 'hat_gen_01.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_02.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_03.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_04.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_05.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_06.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_07.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_08.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_09.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_10.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_11.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_12.png'; HoleMode = 'none' }
    )
  },
  @{
    Path = (Find-Sheet 'sheet_hats_b_acc_a')
    Items = @(
      @{ Out = 'hat_gen_13.png'; HoleMode = 'purewhite' },
      @{ Out = 'hat_gen_14.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_15.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_16.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_17.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_18.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_19.png'; HoleMode = 'none' },
      @{ Out = 'hat_gen_20.png'; HoleMode = 'none' },
      @{ Out = 'acc_gen_01.png'; HoleMode = 'lens' },
      @{ Out = 'acc_gen_02.png'; HoleMode = 'purewhite' },
      @{ Out = 'acc_gen_03.png'; HoleMode = 'none' },
      @{ Out = 'acc_gen_04.png'; HoleMode = 'purewhite' }
    )
  },
  @{
    Path = (Find-Sheet 'sheet_outfits_a')
    Items = @(
      @{ Out = 'outfit_gen_01.png'; HoleMode = 'none' },
      @{ Out = 'outfit_gen_02.png'; HoleMode = 'topstrap' },
      @{ Out = 'outfit_gen_03.png'; HoleMode = 'none' },
      @{ Out = 'outfit_gen_04.png'; HoleMode = 'none' },
      @{ Out = 'outfit_gen_05.png'; HoleMode = 'topstrap' },
      @{ Out = 'outfit_gen_06.png'; HoleMode = 'topstrap' },
      @{ Out = 'outfit_gen_07.png'; HoleMode = 'topstrap' },
      @{ Out = 'outfit_gen_08.png'; HoleMode = 'topstrap' },
      @{ Out = 'outfit_gen_09.png'; HoleMode = 'none' },
      @{ Out = 'outfit_gen_10.png'; HoleMode = 'topstrap' },
      @{ Out = 'outfit_gen_11.png'; HoleMode = 'topstrap' },
      @{ Out = 'outfit_gen_12.png'; HoleMode = 'topstrap' }
    )
  },
  @{
    Path = (Find-Sheet 'sheet_outfits_b_acc_b')
    Items = @(
      @{ Out = 'outfit_gen_13.png'; HoleMode = 'none' },
      @{ Out = 'outfit_gen_14.png'; HoleMode = 'none' },
      @{ Out = 'outfit_gen_15.png'; HoleMode = 'none' },
      @{ Out = 'outfit_gen_16.png'; HoleMode = 'none' },
      @{ Out = 'outfit_gen_17.png'; HoleMode = 'none' },
      @{ Out = 'outfit_gen_18.png'; HoleMode = 'none' },
      @{ Out = 'outfit_gen_19.png'; HoleMode = 'none' },
      @{ Out = 'outfit_gen_20.png'; HoleMode = 'none' },
      @{ Out = 'acc_gen_05.png'; HoleMode = 'none' },
      @{ Out = 'acc_gen_06.png'; HoleMode = 'none' },
      @{ Out = 'acc_gen_07.png'; HoleMode = 'none' },
      @{ Out = 'acc_gen_08.png'; HoleMode = 'purewhite' }
    )
  },
  @{
    Path = (Find-Sheet 'sheet_acc_c')
    Items = @(
      @{ Out = 'acc_gen_09.png'; HoleMode = 'none' },
      @{ Out = 'acc_gen_10.png'; HoleMode = 'none' },
      @{ Out = 'acc_gen_11.png'; HoleMode = 'purewhite' },
      @{ Out = 'acc_gen_12.png'; HoleMode = 'purewhite' },
      @{ Out = 'acc_gen_13.png'; HoleMode = 'purewhite' },
      @{ Out = 'acc_gen_14.png'; HoleMode = 'purewhite' },
      @{ Out = 'acc_gen_15.png'; HoleMode = 'none' },
      @{ Out = 'acc_gen_16.png'; HoleMode = 'purewhite' },
      @{ Out = 'acc_gen_17.png'; HoleMode = 'none' },
      @{ Out = 'acc_gen_18.png'; HoleMode = 'purewhite' },
      @{ Out = 'acc_gen_19.png'; HoleMode = 'none' },
      @{ Out = 'acc_gen_20.png'; HoleMode = 'none' }
    )
  }
)

function Find-BestSplit([byte[]]$bytes, [int]$stride, [int]$w, [int]$h, [bool]$isHorizontal, [int]$approx) {
  $range = 24
  $bestPos = $approx
  $bestScore = -1
  $start = [Math]::Max(8, $approx - $range)
  $end = if ($isHorizontal) { [Math]::Min($h - 8, $approx + $range) } else { [Math]::Min($w - 8, $approx + $range) }
  for ($p = $start; $p -le $end; $p++) {
    $whiteCount = 0
    if ($isHorizontal) {
      $rowOff = $p * $stride
      for ($x = 0; $x -lt $w; $x += 2) {
        $i = $rowOff + $x * 4
        if ($bytes[$i] -ge 242 -and $bytes[$i+1] -ge 242 -and $bytes[$i+2] -ge 242) { $whiteCount++ }
      }
    } else {
      for ($y = 0; $y -lt $h; $y += 2) {
        $i = $y * $stride + $p * 4
        if ($bytes[$i] -ge 242 -and $bytes[$i+1] -ge 242 -and $bytes[$i+2] -ge 242) { $whiteCount++ }
      }
    }
    if ($whiteCount -gt $bestScore) {
      $bestScore = $whiteCount
      $bestPos = $p
    }
  }
  return $bestPos
}

$totalSaved = 0

foreach ($sheet in $Sheets) {
  $srcImg = [System.Drawing.Bitmap]::FromFile($sheet.Path)
  $w = $srcImg.Width
  $h = $srcImg.Height
  $bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.DrawImage($srcImg, 0, 0, $w, $h)
  $g.Dispose()
  $srcImg.Dispose()

  $rect = New-Object System.Drawing.Rectangle(0, 0, $w, $h)
  $bd = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $len = [Math]::Abs($bd.Stride) * $h
  $sheetBytes = New-Object byte[] $len
  [System.Runtime.InteropServices.Marshal]::Copy($bd.Scan0, $sheetBytes, 0, $len)
  $sheetStride = $bd.Stride
  $bmp.UnlockBits($bd)

  $colSplits = @(0, (Find-BestSplit $sheetBytes $sheetStride $w $h $false ([int]($w * 0.25))), (Find-BestSplit $sheetBytes $sheetStride $w $h $false ([int]($w * 0.50))), (Find-BestSplit $sheetBytes $sheetStride $w $h $false ([int]($w * 0.75))), $w)
  $rowSplits = @(0, (Find-BestSplit $sheetBytes $sheetStride $w $h $true ([int]($h * 0.333))), (Find-BestSplit $sheetBytes $sheetStride $w $h $true ([int]($h * 0.667))), $h)

  for ($row = 0; $row -lt 3; $row++) {
    for ($col = 0; $col -lt 4; $col++) {
      $itemIdx = $row * 4 + $col
      $meta = $sheet.Items[$itemIdx]
      $x0 = $colSplits[$col]
      $x1 = $colSplits[$col + 1]
      $y0 = $rowSplits[$row]
      $y1 = $rowSplits[$row + 1]
      $cw = $x1 - $x0
      $ch = $y1 - $y0

      $cellBytes = New-Object byte[] ($cw * $ch * 4)
      for ($cy = 0; $cy -lt $ch; $cy++) {
        $srcOff = ($y0 + $cy) * $sheetStride + $x0 * 4
        $dstOff = $cy * $cw * 4
        [Array]::Copy($sheetBytes, $srcOff, $cellBytes, $dstOff, $cw * 4)
      }

      # Border flood-fill to remove solid white background
      $totalPx = $cw * $ch
      $visited = New-Object byte[] $totalPx
      $queue = New-Object int[] $totalPx
      $qh = 0
      $qt = 0

      for ($cx = 0; $cx -lt $cw; $cx++) {
        foreach ($cy in @(0, ($ch - 1))) {
          $idx = $cy * $cw + $cx
          if ($visited[$idx] -eq 0) {
            $o = $idx * 4
            $b = $cellBytes[$o]; $g2 = $cellBytes[$o+1]; $r = $cellBytes[$o+2]
            $mx = [Math]::Max($r, [Math]::Max($g2, $b))
            $mn = [Math]::Min($r, [Math]::Min($g2, $b))
            if ($mn -ge 228 -and ($mx - $mn) -le 26) {
              $visited[$idx] = 1
              $queue[$qt++] = $idx
            }
          }
        }
      }
      for ($cy = 0; $cy -lt $ch; $cy++) {
        foreach ($cx in @(0, ($cw - 1))) {
          $idx = $cy * $cw + $cx
          if ($visited[$idx] -eq 0) {
            $o = $idx * 4
            $b = $cellBytes[$o]; $g2 = $cellBytes[$o+1]; $r = $cellBytes[$o+2]
            $mx = [Math]::Max($r, [Math]::Max($g2, $b))
            $mn = [Math]::Min($r, [Math]::Min($g2, $b))
            if ($mn -ge 228 -and ($mx - $mn) -le 26) {
              $visited[$idx] = 1
              $queue[$qt++] = $idx
            }
          }
        }
      }

      while ($qh -lt $qt) {
        $idx = $queue[$qh++]
        $cellBytes[$idx * 4 + 3] = 0
        $cx = $idx % $cw
        $cy = [int](($idx - $cx) / $cw)

        if ($cx -gt 0) {
          $n = $idx - 1
          if ($visited[$n] -eq 0) {
            $o = $n * 4
            $b = $cellBytes[$o]; $g2 = $cellBytes[$o+1]; $r = $cellBytes[$o+2]
            $mx = [Math]::Max($r, [Math]::Max($g2, $b))
            $mn = [Math]::Min($r, [Math]::Min($g2, $b))
            if ($mn -ge 228 -and ($mx - $mn) -le 26) { $visited[$n] = 1; $queue[$qt++] = $n }
          }
        }
        if ($cx + 1 -lt $cw) {
          $n = $idx + 1
          if ($visited[$n] -eq 0) {
            $o = $n * 4
            $b = $cellBytes[$o]; $g2 = $cellBytes[$o+1]; $r = $cellBytes[$o+2]
            $mx = [Math]::Max($r, [Math]::Max($g2, $b))
            $mn = [Math]::Min($r, [Math]::Min($g2, $b))
            if ($mn -ge 228 -and ($mx - $mn) -le 26) { $visited[$n] = 1; $queue[$qt++] = $n }
          }
        }
        if ($cy -gt 0) {
          $n = $idx - $cw
          if ($visited[$n] -eq 0) {
            $o = $n * 4
            $b = $cellBytes[$o]; $g2 = $cellBytes[$o+1]; $r = $cellBytes[$o+2]
            $mx = [Math]::Max($r, [Math]::Max($g2, $b))
            $mn = [Math]::Min($r, [Math]::Min($g2, $b))
            if ($mn -ge 228 -and ($mx - $mn) -le 26) { $visited[$n] = 1; $queue[$qt++] = $n }
          }
        }
        if ($cy + 1 -lt $ch) {
          $n = $idx + $cw
          if ($visited[$n] -eq 0) {
            $o = $n * 4
            $b = $cellBytes[$o]; $g2 = $cellBytes[$o+1]; $r = $cellBytes[$o+2]
            $mx = [Math]::Max($r, [Math]::Max($g2, $b))
            $mn = [Math]::Min($r, [Math]::Min($g2, $b))
            if ($mn -ge 228 -and ($mx - $mn) -le 26) { $visited[$n] = 1; $queue[$qt++] = $n }
          }
        }
      }

      # Optional enclosed pure-white hole clearing for straps/rings/collars/handles
      if ($meta.HoleMode -eq 'purewhite' -or $meta.HoleMode -eq 'topstrap') {
        $yLimit = if ($meta.HoleMode -eq 'topstrap') { [int]($ch * 0.28) } else { $ch }
        for ($cy = 0; $cy -lt $yLimit; $cy++) {
          for ($cx = 0; $cx -lt $cw; $cx++) {
            $idx = $cy * $cw + $cx
            if ($visited[$idx] -eq 1) { continue }
            $o = $idx * 4
            $b = $cellBytes[$o]; $g2 = $cellBytes[$o+1]; $r = $cellBytes[$o+2]
            if ($r -ge 248 -and $g2 -ge 248 -and $b -ge 248) {
              $cellBytes[$o + 3] = 0
              $visited[$idx] = 1
            }
          }
        }
      }

      # Soft 1px anti-alias fringe cleanup on bright neutral pixels touching cleared background
      for ($cy = 1; $cy -lt ($ch - 1); $cy++) {
        for ($cx = 1; $cx -lt ($cw - 1); $cx++) {
          $idx = $cy * $cw + $cx
          $o = $idx * 4
          if ($cellBytes[$o + 3] -eq 0) { continue }
          $touchesBg = ($visited[$idx - 1] -eq 1) -or ($visited[$idx + 1] -eq 1) -or ($visited[$idx - $cw] -eq 1) -or ($visited[$idx + $cw] -eq 1)
          if ($touchesBg) {
            $b = $cellBytes[$o]; $g2 = $cellBytes[$o+1]; $r = $cellBytes[$o+2]
            $mx = [Math]::Max($r, [Math]::Max($g2, $b))
            $mn = [Math]::Min($r, [Math]::Min($g2, $b))
            if ($mn -ge 180 -and ($mx - $mn) -le 28) {
              $fade = [Math]::Max(0, [Math]::Min(255, [int]((250 - $mn) * 3.5)))
              $cellBytes[$o + 3] = [byte]$fade
            }
          }
        }
      }

      # Make cat-eye lenses translucent
      if ($meta.HoleMode -eq 'lens') {
        for ($idx = 0; $idx -lt $totalPx; $idx++) {
          $o = $idx * 4
          if ($cellBytes[$o + 3] -lt 40) { continue }
          $b = $cellBytes[$o]; $g2 = $cellBytes[$o+1]; $r = $cellBytes[$o+2]
          if ($r -gt 220 -and $g2 -gt 215 -and $b -gt 220 -and ($r - $g2) -lt 30) {
            $cellBytes[$o + 3] = 90
          }
        }
      }

      # Compute tight opaque bounding box
      $minX = $cw; $minY = $ch; $maxX = -1; $maxY = -1
      for ($cy = 0; $cy -lt $ch; $cy++) {
        for ($cx = 0; $cx -lt $cw; $cx++) {
          if ($cellBytes[($cy * $cw + $cx) * 4 + 3] -gt 24) {
            if ($cx -lt $minX) { $minX = $cx }
            if ($cx -gt $maxX) { $maxX = $cx }
            if ($cy -lt $minY) { $minY = $cy }
            if ($cy -gt $maxY) { $maxY = $cy }
          }
        }
      }
      if ($maxX -le $minX -or $maxY -le $minY) { throw "Empty cell for $($meta.Out)" }

      $cellBmp = New-Object System.Drawing.Bitmap($cw, $ch, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $cbd = $cellBmp.LockBits((New-Object System.Drawing.Rectangle(0, 0, $cw, $ch)), [System.Drawing.Imaging.ImageLockMode]::WriteOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      [System.Runtime.InteropServices.Marshal]::Copy($cellBytes, 0, $cbd.Scan0, $cellBytes.Length)
      $cellBmp.UnlockBits($cbd)

      # Scale contain into 160x160 transparent RGBA PNG with 6px padding
      $outBmp = New-Object System.Drawing.Bitmap(160, 160, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $og = [System.Drawing.Graphics]::FromImage($outBmp)
      $og.Clear([System.Drawing.Color]::Transparent)
      $og.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $og.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
      $og.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

      $tw = $maxX - $minX + 1
      $th = $maxY - $minY + 1
      $avail = 148.0
      $sc = [Math]::Min($avail / $tw, $avail / $th)
      $dw = [float]($tw * $sc)
      $dh = [float]($th * $sc)
      $dx = [float]((160.0 - $dw) / 2.0)
      $dy = [float]((160.0 - $dh) / 2.0)

      $srcRect = New-Object System.Drawing.RectangleF($minX, $minY, $tw, $th)
      $dstRect = New-Object System.Drawing.RectangleF($dx, $dy, $dw, $dh)
      $og.DrawImage($cellBmp, $dstRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
      $og.Dispose()
      $cellBmp.Dispose()

      $outPath = Join-Path $OutDir $meta.Out
      $outBmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
      $outBmp.Dispose()
      $totalSaved++
    }
  }
  $bmp.Dispose()
}

Write-Output "Successfully sliced $totalSaved PNG sprites into $OutDir"
