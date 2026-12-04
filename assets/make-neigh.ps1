param([string]$Out = 'D:\SDD\assets\neigh.wav')
# Synthesizes a short, soft "whinny": a nasal harmonic tone whose pitch rises,
# then wobbles downward with an accelerating vibrato. Fully self-generated.
$sr = 22050
$dur = 1.35
$n = [int]($sr * $dur)
$samples = New-Object 'System.Int16[]' $n
$phase = 0.0
$vibPhase = 0.0
for ($i = 0; $i -lt $n; $i++) {
  $t = $i / $sr
  if ($t -lt 0.22) { $base = 620 + (1050 - 620) * ($t / 0.22) }
  else { $u = ($t - 0.22) / ($dur - 0.22); $base = 1050 - (1050 - 430) * [Math]::Pow($u, 0.8) }
  $vibRate = 9 + 7 * ($t / $dur)
  $vibDepth = 0.04 + 0.08 * ($t / $dur)
  $vibPhase += 2 * [Math]::PI * $vibRate / $sr
  $f = $base * (1 + $vibDepth * [Math]::Sin($vibPhase))
  $phase += 2 * [Math]::PI * $f / $sr
  $v = [Math]::Sin($phase) + 0.45 * [Math]::Sin(2 * $phase) + 0.25 * [Math]::Sin(3 * $phase) + 0.12 * [Math]::Sin(4 * $phase)
  # envelope: soft attack, gentle tremolo, long fade
  $attack = [Math]::Min(1.0, $t / 0.06)
  $release = [Math]::Pow([Math]::Max(0.0, 1 - $t / $dur), 1.3)
  $trem = 0.85 + 0.15 * [Math]::Sin($vibPhase)
  $amp = 0.22 * $attack * $release * $trem
  $samples[$i] = [int16]([Math]::Max(-1.0, [Math]::Min(1.0, $v * $amp / 1.8)) * 32767)
}
$dataBytes = $n * 2
$ms = New-Object System.IO.MemoryStream
$w = New-Object System.IO.BinaryWriter($ms)
$w.Write([Text.Encoding]::ASCII.GetBytes('RIFF')); $w.Write([int](36 + $dataBytes)); $w.Write([Text.Encoding]::ASCII.GetBytes('WAVE'))
$w.Write([Text.Encoding]::ASCII.GetBytes('fmt ')); $w.Write([int]16); $w.Write([int16]1); $w.Write([int16]1)
$w.Write([int]$sr); $w.Write([int]($sr * 2)); $w.Write([int16]2); $w.Write([int16]16)
$w.Write([Text.Encoding]::ASCII.GetBytes('data')); $w.Write([int]$dataBytes)
foreach ($s in $samples) { $w.Write($s) }
$w.Flush()
[IO.File]::WriteAllBytes($Out, $ms.ToArray())
"wrote $Out ($((Get-Item $Out).Length) bytes)"
