class_name AudioWorker
extends RefCounted
## Fila de geração de áudio numa thread do WorkerThreadPool (uma tarefa por vez, em ordem de prioridade).
## A thread principal chama poll() a cada quadro e recebe os resultados prontos.

var _m: Mutex = Mutex.new()
var _queue: Array = []  # [prio, seq, key, Callable]
var _done: Array = []  # [key, resultado]
var _task: int = -1
var _seq: int = 0
var abort: bool = false
var running_key: String = ""


func push(key: String, fn: Callable, prio: int = 0) -> void:
	_m.lock()
	_seq += 1
	_queue.append([prio, _seq, key, fn])
	_queue.sort_custom(func(a: Array, b: Array) -> bool: return int(a[0]) > int(b[0]) or (int(a[0]) == int(b[0]) and int(a[1]) < int(b[1])))
	_m.unlock()
	_kick()


func has(key: String) -> bool:
	_m.lock()
	var found: bool = running_key == key
	for it in _queue:
		if str(it[2]) == key:
			found = true
	_m.unlock()
	return found


func pending() -> int:
	_m.lock()
	var c: int = _queue.size() + (1 if running_key != "" else 0)
	_m.unlock()
	return c


func _kick() -> void:
	if abort:
		return
	if _task != -1 and not WorkerThreadPool.is_task_completed(_task):
		return
	if _task != -1:
		WorkerThreadPool.wait_for_task_completion(_task)
		_task = -1
	_m.lock()
	var empty: bool = _queue.is_empty()
	_m.unlock()
	if not empty:
		_task = WorkerThreadPool.add_task(_run, false, "audio")


func _run() -> void:
	while not abort:
		_m.lock()
		if _queue.is_empty():
			running_key = ""
			_m.unlock()
			return
		var it: Array = _queue.pop_front()
		running_key = str(it[2])
		_m.unlock()
		var r: Variant = (it[3] as Callable).call()
		_m.lock()
		_done.append([str(it[2]), r])
		running_key = ""
		_m.unlock()


## Resultados prontos desde a última chamada (e religa a thread se a fila ainda tem coisa).
func poll() -> Array:
	_m.lock()
	var d: Array = _done
	_done = []
	_m.unlock()
	_kick()
	return d


func stop() -> void:
	abort = true
	if _task != -1:
		WorkerThreadPool.wait_for_task_completion(_task)
		_task = -1
