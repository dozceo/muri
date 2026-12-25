# Performance modes: what they change, and why

Muri changes only what has a reason. It writes down how Windows was before the first change, and **Everyday** puts exactly that back. Every value is read back after it is written, and the card says so when Windows refused one.

| | Full speed | Everyday | Saver |
| --- | --- | --- | --- |
| Power mode | Best performance | As you had it | Best power efficiency |
| Processor bursts (boost) | As you had it | As you had it | Off |
| Windows energy saver | As you had it | As you had it | On whenever it runs on battery |
| Screen | Highest refresh rate | As you had it | 60 Hz where the screen has it |
| Programs out of sight | Rest after 3 minutes | Rest after 10, if naps are on | Rest after 2 |
| The room | 3D, on the big graphics chip | 3D | A still picture on the small chip, until you wake it |

## The reasons

- **The big graphics chip matters most on a laptop with two.** People who measured it report roughly 10 to 15 W more while it is awake ([rio #1994](https://github.com/raphamorim/rio/issues/1994)). A 3D desktop is exactly such a program, so Saver rests the room and starts Muri on the small chip ([Electron switches](https://www.electronjs.org/docs/latest/api/command-line-switches)). The scan lists the other programs using it.
- **Processor boost.** One owner saw about a third less drain with it off, in two short, uncontrolled comparisons ([How-To Geek](https://www.howtogeek.com/windows-11-disable-cpu-boost-better-battery-life/)). Your own number is in the card.
- **Naps** use Windows' own efficiency class, which always picks the most efficient speed and cores ([Quality of Service](https://learn.microsoft.com/en-us/windows/win32/procthread/quality-of-service)).
- **Energy saver** dims the screen by 30% and holds back background work ([Energy saver](https://learn.microsoft.com/en-us/windows-hardware/design/component-guidelines/energy-saver)).

## What was left out, because it doesn't help or isn't safe

- **The Ultimate Performance plan.** Measured within noise of Balanced ([How-To Geek](https://www.howtogeek.com/windows-11-performance-tweaks-dont-solve-problem-you-think/)), and it costs battery.
- **Switching off lots of services.** An idle service uses no processor time, and SysMain is the one that squeezes memory.
- **Emptying every program's memory at once.** The number looks better, then the programs read it all back.
- **Stopping the graphics driver's own services.** It can save more, but needs administrator rights and breaks the driver's control panel.
- **Touching antivirus programs, games, or anything inside the Windows folder.**
