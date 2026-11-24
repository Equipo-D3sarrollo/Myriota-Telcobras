"""Envía una trama hex al FlexSense a través del conversor USR-TCP232-304 (modo TCP Server).

Uso:  python enviar_trama.py 0102A0FF --ip 192.168.0.7 --puerto 23

Espera el "READY" que el FlexSense anuncia cada 15 s, manda la trama y muestra la respuesta
("OK <id>" = encolada para el satélite, "ERR ..." = rechazada).
"""
import argparse
import re
import socket
import sys
import time


def leer_linea(s: socket.socket, hasta: float) -> str | None:
    buf = b""
    while time.time() < hasta:
        s.settimeout(max(0.1, hasta - time.time()))
        try:
            ch = s.recv(1)
        except socket.timeout:
            break
        if not ch:
            raise ConnectionError("el conversor cerró la conexión")
        if ch == b"\n":
            return buf.decode(errors="replace").strip()
        buf += ch
    return None


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("trama", help="hex sin espacios, máx. 40 caracteres (20 bytes)")
    p.add_argument("--ip", default="192.168.0.7")
    p.add_argument("--puerto", type=int, default=23)
    p.add_argument("--espera", type=float, default=40, help="segundos máximos esperando READY")
    a = p.parse_args()

    trama = a.trama.strip()
    if not re.fullmatch(r"([0-9a-fA-F]{2}){1,20}", trama):
        print("La trama debe ser hex de 1 a 20 bytes, p. ej. 0102A0FF")
        return 2

    with socket.create_connection((a.ip, a.puerto), timeout=5) as s:
        print(f"Conectado a {a.ip}:{a.puerto}. Esperando READY (hasta {a.espera:.0f} s)...")
        fin = time.time() + a.espera
        while True:
            linea = leer_linea(s, fin)
            if linea is None:
                print("No llegó READY: revisa cableado A/B/G, 115200 8N1 y que la app esté cargada.")
                return 1
            if linea:
                print("<", linea)
            if linea == "READY":
                break
        # RS-485 es half-duplex: si se responde al instante, el FlexSense aún no pasa a escuchar.
        time.sleep(0.3)
        s.sendall(trama.encode() + b"\n")
        print(">", trama)
        respuesta = leer_linea(s, time.time() + 5)
        print("<", respuesta if respuesta is not None else "(sin respuesta)")
        return 0 if respuesta and respuesta.startswith("OK") else 1


if __name__ == "__main__":
    sys.exit(main())
