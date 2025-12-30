# Group Message Forwarding

通过 Napcat + PostgreSQL 实现查看 QQ 群消息。

目前只支持文本和图片消息。欢迎贡献

## 部署

```yml
# docker-compose.yml
# NAPCAT_UID=$(id -u) NAPCAT_GID=$(id -g) docker-compose up -d
version: "3"
services:
  napcat:
    environment:
      - NAPCAT_UID=${NAPCAT_UID}
      - NAPCAT_GID=${NAPCAT_GID}
    ports:
      - 3000:3000
      - 3001:3001
      - 6099:6099
    container_name: napcat
    restart: always
    image: mlikiowa/napcat-docker:latest
    volumes:
      - ./qq:/app/.config/QQ
      - ./config:/app/napcat/config
  db:
    image: postgres
    restart: always
    # set shared memory limit when using docker compose
    shm_size: 128mb
    # or set shared memory limit when deploy via swarm stack
    #volumes:
    #  - type: tmpfs
    #    target: /dev/shm
    #    tmpfs:
    #      size: 134217728 # 128*2^20 bytes = 128Mb
    environment:
      POSTGRES_USER: admin
      POSTGRES_PASSWORD: example
    volumes:
      - ./postgres_lib:/var/lib/postgresql
    ports:
      - "5432:5432"
  adminer:
    image: adminer
    restart: always
    ports:
      - "18080:8080"
    depends_on:
      - db
```
