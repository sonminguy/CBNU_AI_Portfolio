param([Parameter(Mandatory=$true)][string]$Pptx, [Parameter(Mandatory=$true)][string]$OutDir, [string]$Slides = '')
# PowerPoint COM으로 PDF와 슬라이드별 PNG를 만들고, 텍스트 넘침을 점검한다.
$ErrorActionPreference = 'Stop'
$path = (Resolve-Path -LiteralPath $Pptx).Path
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$out = (Resolve-Path -LiteralPath $OutDir).Path
$app = New-Object -ComObject PowerPoint.Application
$pres = $null
$over = [Collections.Generic.List[string]]::new()
try {
    $pres = $app.Presentations.Open($path, $true, $false, $false)
    $pres.SaveAs([IO.Path]::ChangeExtension($path, '.pdf'), 32)
    $want = @()
    if ($Slides) { $want = $Slides.Split(',') | ForEach-Object { [int]$_ } }
    foreach ($s in $pres.Slides) {
        if ($want.Count -gt 0 -and -not ($want -contains $s.SlideIndex)) { continue }
        $s.Export((Join-Path $out ('slide-{0:D2}.png' -f $s.SlideIndex)), 'PNG', 1600, 900)
        foreach ($sh in $s.Shapes) {
            if ($sh.HasTextFrame -and $sh.TextFrame2.HasText) {
                $tr = $sh.TextFrame2.TextRange
                $avail = $sh.Height - $sh.TextFrame2.MarginTop - $sh.TextFrame2.MarginBottom
                if ($tr.BoundHeight -gt ($avail + 2)) { $over.Add(('slide {0}: {1:N1}pt over | {2}' -f $s.SlideIndex, ($tr.BoundHeight - $avail), $tr.Text.Substring(0, [Math]::Min(50, $tr.Text.Length)))) }
            }
            if ($sh.HasTable) {
                for ($r = 1; $r -le $sh.Table.Rows.Count; $r++) { for ($c = 1; $c -le $sh.Table.Columns.Count; $c++) {
                    $cell = $sh.Table.Cell($r, $c).Shape; $tr = $cell.TextFrame2.TextRange
                    $avail = $cell.Height - $cell.TextFrame2.MarginTop - $cell.TextFrame2.MarginBottom
                    if ($tr.BoundHeight -gt ($avail + 2)) { $over.Add(('slide {0}: table cell {1},{2} over' -f $s.SlideIndex, $r, $c)) }
                } }
            }
        }
    }
} finally {
    if ($pres) { $pres.Close() }
    $app.Quit()
}
'slides: ' + (Get-ChildItem $out -Filter 'slide-*.png').Count
if ($over.Count) { 'OVERFLOW:'; $over } else { 'no overflow' }
