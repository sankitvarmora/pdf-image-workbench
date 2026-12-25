# AI models

The AI tools run these on the visitor's device, with [ONNX Runtime](https://onnxruntime.ai) (MIT). `scripts/copy-engines.mjs` puts them in `public/models/`.

| File                 | What it is                                                                                                                                              | Licence      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `subject.onnx`       | U²-Net, stored as 8-bit numbers ("silueta"), 44 MB. Downloaded from the [rembg](https://github.com/danielgatis/rembg) releases, and checked by its hash | Apache-2.0   |
| `subject-small.onnx` | U²-Net small ("u2netp"), 5 MB. From the same place                                                                                                      | Apache-2.0   |
| `upscale-x4.onnx`    | Real-ESRGAN `realesr-general-x4v3`, 2 MB. In Git, because it was converted here                                                                         | BSD-3-Clause |

U²-Net is by Xuebin Qin and others: https://github.com/xuebinqin/U-2-Net

## Make upscale-x4.onnx again

`convert.py` builds the network from the official weights, and `shrink.py` stores them as 16-bit numbers:

```bash
python convert.py realesr-general-x4v3.pth full.onnx
```

```bash
python shrink.py full.onnx upscale-x4.onnx half
```

The weights are at https://github.com/xinntao/Real-ESRGAN/releases/tag/v0.2.5.0. When a model changes, raise `modelsVersion` in `lib/onnx/models.ts`, because browsers keep the old files for a year.

## Licence of Real-ESRGAN

Copyright (c) 2021, Xintao Wang. All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
