# Run on Windows with PowerPoint installed after the isolated desktop check.
param([Parameter(Mandatory=$true)][string]$Directory)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $Directory).Path
$counts = [ordered]@{host=19;players=9;layouts=21;'weekly-template'=3;'Weekly starter'=6}
if(Test-Path -LiteralPath (Join-Path $root 'general.pptx')){$counts.general=163}
$office=New-Object -ComObject PowerPoint.Application
try {
  foreach($name in $counts.Keys){
    $source = Join-Path $root "$name.pptx"
    $deck = $office.Presentations.Open($source,-1,0,0)
    try {
      if($deck.Slides.Count -ne $counts[$name]){throw "Unexpected slide count for $name"}
      foreach($slide in $deck.Slides){
        foreach($shape in $slide.Shapes){
          if(!$shape.HasTextFrame -or !$shape.TextFrame.HasText){continue}
          $range=$shape.TextFrame.TextRange
          if($range.BoundHeight -gt $shape.Height+3 -or $range.BoundWidth -gt $shape.Width+3){
            throw "Overflow in $name on slide $($slide.SlideIndex), shape $($shape.Name)"
          }
        }
        if($name -eq 'layouts' -and $slide.SlideIndex -in 3,12){
          $slide.Export((Join-Path $root "layout$($slide.SlideIndex).png"),"PNG",680,383)
        }
      }
      Write-Output "$name passed with $($deck.Slides.Count) slides"
    } finally {
      $deck.Close()
      [void][Runtime.InteropServices.Marshal]::ReleaseComObject($deck)
    }
  }
} finally {
  # Other presentations may be open in the same application.
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($office)
}
