"""Lee registros Modbus RTU de un equipo RS-485 a través del conversor USR-TCP232-304 (modo TCP Server).

Solo usa la biblioteca estándar de Python 3.10+. No escribe nada en el equipo: solo
funciones de lectura 03 (holding) y 04 (input).

Uso:
  # 1) Buscar en qué dirección responde el equipo (con el conversor ya en la velocidad a probar)
  python leer_modbus.py buscar --ip 192.168.0.7 --desde 1 --hasta 20

  # 2) Leer un bloque de registros de una dirección
  python leer_modbus.py leer --esclavo 1 --funcion 3 --registro 0 --cantidad 10

  # 3) Repetir la lectura cada 10 s y guardarla en CSV (para comparar con la pantalla del medidor)
  python leer_modbus.py leer --esclavo 1 --funcion 3 --registro 0 --cantidad 10 --cada 10 --csv lecturas.csv

La velocidad, paridad y bits NO se eligen aquí: se configuran en la web del conversor
(http://192.168.0.7, puerto serie). Este script solo habla TCP con el conversor.
"""
import argparse
import csv
import socket
import struct
import sys
import time
from datetime import datetime


def crc16(datos: bytes) -> bytes:
    crc = 0xFFFF
    for b in datos:
        crc ^= b
        for _ in range(8):
            crc = (crc >> 1) ^ 0xA001 if crc & 1 else crc >> 1
    return struct.pack("<H", crc)


def pedir(s: socket.socket, esclavo: int, funcion: int, registro: int, cantidad: int, espera: float):
    """Devuelve (lista de registros, None) o (None, motivo)."""
    pdu = struct.pack(">BBHH", esclavo, funcion, registro, cantidad)
    s.sendall(pdu + crc16(pdu))
    esperado = 5 + 2 * cantidad
    buf = b""
    limite = time.time() + espera
    while time.time() < limite:
        s.settimeout(max(0.05, limite - time.time()))
        try:
            trozo = s.recv(256)
        except socket.timeout:
            break
        if not trozo:
            return None, "el conversor cerró la conexión"
        buf += trozo
        if len(buf) >= 5 and buf[1] & 0x80:
            break
        if len(buf) >= esperado:
            break
    if not buf:
        return None, "sin respuesta"
    if len(buf) >= 5 and buf[1] & 0x80:
        if crc16(buf[:3]) != buf[3:5]:
            return None, f"excepción con CRC inválido: {buf.hex()}"
        return None, f"excepción Modbus {buf[2]} (1=función no soportada, 2=registro inválido)"
    if len(buf) < esperado:
        return None, f"respuesta corta: {buf.hex()}"
    buf = buf[:esperado]
    if crc16(buf[:-2]) != buf[-2:]:
        return None, f"CRC inválido: {buf.hex()}"
    if buf[0] != esclavo or buf[1] != funcion:
        return None, f"respuesta de otro equipo o función: {buf.hex()}"
    n = buf[2] // 2
    return list(struct.unpack(f">{n}H", buf[3:3 + 2 * n])), None


def conectar(ip: str, puerto: int) -> socket.socket:
    s = socket.create_connection((ip, puerto), timeout=5)
    s.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
    return s


def vaciar(s: socket.socket):
    s.settimeout(0.05)
    try:
        while s.recv(256):
            pass
    except (socket.timeout, BlockingIOError):
        pass


def cmd_buscar(a) -> int:
    s = conectar(a.ip, a.puerto)
    encontrados = 0
    for esclavo in range(a.desde, a.hasta + 1):
        for funcion in (3, 4):
            vaciar(s)
            regs, motivo = pedir(s, esclavo, funcion, a.registro, 1, a.espera)
            if regs is not None or (motivo and motivo.startswith("excepción Modbus")):
                encontrados += 1
                print(f"\rRESPONDE esclavo={esclavo} función={funcion}: {regs if regs is not None else motivo}")
        print(f"  probado esclavo {esclavo}", end="\r", flush=True)
        time.sleep(0.05)
    print()
    if not encontrados:
        print("Nadie respondió. Revisa: A/B invertidos, velocidad o paridad del conversor, alimentación del equipo.")
    return 0 if encontrados else 1


def cmd_leer(a) -> int:
    s = conectar(a.ip, a.puerto)
    escritor = None
    archivo = None
    if a.csv:
        archivo = open(a.csv, "a", newline="", encoding="utf-8")
        escritor = csv.writer(archivo)
        if archivo.tell() == 0:
            escritor.writerow(["hora_pc", "esclavo", "funcion", "registro_inicial"] +
                              [f"r{a.registro + i}" for i in range(a.cantidad)])
    try:
        while True:
            vaciar(s)
            regs, motivo = pedir(s, a.esclavo, a.funcion, a.registro, a.cantidad, a.espera)
            hora = datetime.now().isoformat(timespec="seconds")
            if regs is None:
                print(f"{hora} ERROR: {motivo}")
            else:
                print(f"{hora}")
                for i, v in enumerate(regs):
                    r = a.registro + i
                    print(f"  reg {r:5d} (0x{r:04X}) = {v:5d}  0x{v:04X}  con signo {v - 65536 if v > 32767 else v}")
                for i in range(0, len(regs) - 1, 2):
                    alto_bajo = (regs[i] << 16) | regs[i + 1]
                    bajo_alto = (regs[i + 1] << 16) | regs[i]
                    print(f"  par {a.registro + i}-{a.registro + i + 1}: 32 bits AB={alto_bajo}  BA={bajo_alto}")
                if escritor:
                    escritor.writerow([hora, a.esclavo, a.funcion, a.registro] + regs)
                    archivo.flush()
            if not a.cada:
                return 0 if regs is not None else 1
            time.sleep(a.cada)
    except KeyboardInterrupt:
        return 0
    finally:
        if archivo:
            archivo.close()


def main() -> int:
    p = argparse.ArgumentParser(description="Lectura Modbus RTU por el conversor USR-TCP232-304")
    p.add_argument("--ip", default="192.168.0.7")
    p.add_argument("--puerto", type=int, default=23)
    p.add_argument("--espera", type=float, default=1.0, help="segundos por respuesta")
    sub = p.add_subparsers(dest="cmd", required=True)

    b = sub.add_parser("buscar", help="probar direcciones de esclavo")
    b.add_argument("--desde", type=int, default=1)
    b.add_argument("--hasta", type=int, default=20)
    b.add_argument("--registro", type=int, default=0)

    l = sub.add_parser("leer", help="leer un bloque de registros")
    l.add_argument("--esclavo", type=int, required=True)
    l.add_argument("--funcion", type=int, choices=(3, 4), default=3)
    l.add_argument("--registro", type=lambda x: int(x, 0), default=0, help="decimal o 0x...")
    l.add_argument("--cantidad", type=int, default=10)
    l.add_argument("--cada", type=float, default=0, help="repetir cada N segundos (Ctrl+C para parar)")
    l.add_argument("--csv", help="archivo CSV donde agregar cada lectura")

    a = p.parse_args(sys.argv[1:] if len(sys.argv) > 1 else ["--help"])
    if a.cmd == "leer" and not 1 <= a.cantidad <= 125:
        p.error("--cantidad debe estar entre 1 y 125")
    try:
        return cmd_buscar(a) if a.cmd == "buscar" else cmd_leer(a)
    except OSError as e:
        print(f"No se pudo hablar con el conversor en {a.ip}:{a.puerto}: {e}")
        return 2


if __name__ == "__main__":
    sys.exit(main())
