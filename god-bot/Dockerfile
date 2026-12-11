FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

# git is only needed to install the pinned mineflayer / minecraft-protocol commits.
RUN apk add --no-cache --virtual .git-deps git

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

# Minecraft 26.3 support is not in the latest published minecraft-data yet.
# Overlay the upstream pc_26_3 data branch (pinned by commit) so mineflayer can
# speak protocol 777 to the Purpur 26.3 server.
RUN set -eux; \
    SHA=312f3cada17a7d9e2e1a1834fe26f17296163096; \
    BASE="https://raw.githubusercontent.com/suisarbre/minecraft-data/${SHA}"; \
    MD=/app/node_modules/minecraft-data/minecraft-data; \
    mkdir -p "$MD/data/pc/26.3"; \
    for f in attributes biomes blockCollisionShapes blockLoot blocks commands effects enchantments entities entityLoot foods instruments items language loginPacket materials particles protocol recipes sounds tints version; do \
      wget -qO "$MD/data/pc/26.3/$f.json" "$BASE/data/pc/26.3/$f.json"; \
    done; \
    wget -qO "$MD/data/pc/26.3/proto.yml" "$BASE/data/pc/26.3/proto.yml"; \
    wget -qO "$MD/data/dataPaths.json" "$BASE/data/dataPaths.json"; \
    wget -qO "$MD/data/pc/common/versions.json" "$BASE/data/pc/common/versions.json"; \
    wget -qO "$MD/data/pc/common/protocolVersions.json" "$BASE/data/pc/common/protocolVersions.json"; \
    wget -qO "$MD/data/pc/common/features.json" "$BASE/data/pc/common/features.json"; \
    node -e "const d=require('$MD/data/dataPaths.json'); if (!d.pc['26.3']) throw new Error('26.3 data paths missing'); console.log('Minecraft 26.3 data overlay ready')"; \
    # prismarine-chunk 1.41.0 maps 26.1 but not 26.3; the 26.3 chunk format is
    # the same 1.18+ format, so reuse that implementation.
    node -e "const fs=require('fs'); const f='/app/node_modules/prismarine-chunk/src/index.js'; let s=fs.readFileSync(f,'utf8'); if (!s.includes('26.3:')) { s=s.replace(\"26.1: require('./pc/1.18/chunk')\", \"26.1: require('./pc/1.18/chunk'),\\n    26.3: require('./pc/1.18/chunk')\"); fs.writeFileSync(f,s); } if (!fs.readFileSync(f,'utf8').includes('26.3:')) throw new Error('prismarine-chunk 26.3 patch failed'); console.log('prismarine-chunk 26.3 mapping ready')"; \
    # prismarine-physics 1.11.1 gates physics features at 26.1; 26.3 behaves
    # the same (upstream PR #157).
    node -e "const fs=require('fs'); const f='/app/node_modules/prismarine-physics/lib/features.json'; const j=JSON.parse(fs.readFileSync(f,'utf8')); for (const feat of j) { if (feat.versions.includes('26.1') && !feat.versions.includes('26.3')) feat.versions.push('26.3'); } fs.writeFileSync(f, JSON.stringify(j, null, 2)); const liquid=j.find(x=>x.name==='proportionalLiquidGravity'); if (!liquid || !liquid.versions.includes('26.3')) throw new Error('prismarine-physics 26.3 patch failed'); console.log('prismarine-physics 26.3 mapping ready')"; \
    apk del .git-deps; \
    rm -rf /var/cache/apk/*

# Application code only — no native/rendering packages (100% headless).
COPY bot.js ./

CMD ["node", "bot.js"]
