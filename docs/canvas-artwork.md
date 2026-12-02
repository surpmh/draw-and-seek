# 캔버스 원본

`artwork.png`는 새 놀이공원 도안의 3840×2160 PNG 원본이다. 원본 파일은 리사이즈하지 않고 보관한다.

`artwork-upscayl-4x.webp`는 Upscayl의 `digital-art-4x` 모델로 원본을 4배 처리한 15360×8640 무손실 마스터다. 운영 고해상도 타일은 이 파일로 만든다.

이 마스터는 약 74MB라 Git에 넣지 않고(`.gitignore`) Supabase Free의 파일당 50MB 업로드 한도도 넘어 Storage에도 올리지 않는다. 작업자 로컬에 보관하고 별도로 백업한다. 파일이 같은지는 SHA-256으로 확인한다.

```text
3160f4de50b48dd30cf19d09e7a176fa1256e6be176ed220ed46e7f14ecb21ed  artwork-upscayl-4x.webp
```

```bash
npm run seed -- artwork-upscayl-4x.webp --world-width 4096 --world-height 2305 --pixel-ratio 4
```

운영 좌표는 유지하고 상세도 레벨 4·5만 추가한다. 자세한 결정과 검증 방법은 [고해상도 캔버스 구조](architecture/high-resolution-canvas.md)에 기록했다.

로컬 타일은 `npm run seed -- artwork.png`로 원본 크기에 맞춰 생성한다. 출력은 512px 타일 57개이며 `data/tiles/`는 생성물이므로 Git에서 제외한다.

운영 캔버스의 좌표 크기는 기존 그림의 위치를 보존하기 위해 4096×2305로 유지한다. 운영용 타일 생성 시 원본을 이 좌표 크기에 맞춰 렌더링하고, 기존 미발견 그림을 새 배경 위에 재합성해야 한다. 원본 크기로 운영 메타데이터를 줄이면 기존 그림 일부가 캔버스 바깥에 남게 된다.

교체 순서는 기존 DB·Storage 스냅샷 보관, 새 배경 타일 생성, 미발견 그림 재합성, 타일 업로드, 메타데이터 확인, `bump_canvas_version` 호출이다. 타일 업로드가 모두 끝난 뒤에만 버전을 올려 브라우저의 이전 캐시를 무효화한다. 단순히 `sync-storage`로 로컬 서빙 타일을 운영에 덮어쓰면 운영의 그림이 지워질 수 있으므로 운영 그림을 기준으로 합성한다.
