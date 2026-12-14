---
title: Flow Control in npm
author: Isaac Z. Schlueter
date: 2010-09-01T03:29:18Z
node: 0.2.0
---

Flow control is a popular subject in NodeJS.  Since most of us learned synchronous object-oriented programming patterns in school, it can be a bit of a shift to really leverage asynchronous functional programming for all it can do.

As it turns out, a great way to leverage huge chunks of the node API is to build a package manager.  npm has to do a lot of stuff with the file system, child processes, and HTTP requests to the registry.  Fetching and building packages is a lot of "laundry list" programming.  That is, the algorithms are very simple (fetch this file, put it over there, run that script, etc.), but there's a lot to do, and you've gotta make sure everything gets done right (and in the right order).

To keep this from getting out of hand, I've leveraged two fairly low-level patterns that are found throughout the NodeJS API, but which I haven't seen documented anywhere yet, and which I'm calling "the Action/Callback pattern".

## Action functions

Action functions can take a variable amount of arguments, but the *last* argument is always a callback function.  It MUST call that cb exactly one time, once it's done doing stuff.

## Callback functions

Callback functions can take any number of arguments, but the *first* argument is always an error or null.

## Example

You've probably seen this example:

[read-file-example.js](flow-control-in-npm/read-file-example.js)

```js
fs.readFile("/etc/passwd", function (er, data) {
  if (er) throw er
  // doSomething(data)
})
```

`fs.readFile` is an action function.  The function being passed to it, `function (er, data)...` is a callback function.

## Consistent Patterns are Consistent

Every function in npm, if it does something async, does it using this mechanism.

Every callback function in npm, will expect an error argument as the first argument, so calling it like that will always bubble the error up.

## Polymorphism Wins

Because of this consistent pattern, there is a lot of room for powerful creativity.

### `asyncMap(list, fn, cb)`

Let's say you have a list of filenames, and you have to remove each one.  A pretty typical use case in npm, but once you generalize "do this to those", you start noticing nails in need of a hammer.

`asyncMap` is the answer for that.  (The current async-map.js in npm is a bit more complicated, because it allows you to specify a list of functions rather than just one.)

[async-map.js](flow-control-in-npm/async-map.js)

```js
function asyncMap (list, fn, cb_) {
  if (typeof cb_ !== "function") throw new Error(
    "No callback provided to asyncMap")
  var data = []
    , errState = null
    , l = list.length
  if (!l) return cb_(null, [])
  function cb (er, d) {
    if (errState) return
    if (arguments.length > 1) data = data.concat(d)
    if (er) return cb_(errState = er, data)
    else if (-- l === 0) cb_(errState, data)
  }
  list.forEach(function (ar) { fn(ar, cb) })
}
```

Note that the top-level `cb_` function is called with an array of all the results.  So, data is being proxied up, as well as errors.  (That's why it's called async**Map**, rather than async**ForEach**.)

So, now we can simply do this:

[remove-file-list.js](flow-control-in-npm/remove-file-list.js)

```js
function removeFileList(fileList, cb) {
  asyncMap(fileList, rm, cb)
}
```

### Proxying

You catch that?  An Action function can pass its own cb over to another Action function if it doesn't need to do anything with success or failure.  We could also have done something like this:

[proxying.js](flow-control-in-npm/proxying.js)

```js
function removeFileList (fileList, cb) {
  asyncMap(fileList, rm, function (er) {
    if (er) log("Failed to remove fileList!")
    cb(er)
  })
}
```

### `chain(fn1, fn2, ..., cb)`

There are other cases where you want to make sure that a list of functions are called in a specific order.  For instance, we need to make sure that all `preinstall` scripts are done running before starting in on the `install` scripts.  That's where `chain` comes in handy.

`chain` takes a list of function arguments which take a callback, and a final argument which is the ultimate callback function.

[chain.js](flow-control-in-npm/chain.js)

```js
function chain () {
  var steps = Array.prototype.slice.call(arguments)
    , cb_ = steps.pop()
    , n = 0
    , l = steps.length
  function cb (er) {
    if (er) return cb_(er)
    if (++ n === l) return cb_()
    steps[n](cb)
  }
  steps[n](cb)
}
```

### chain 2

This is great, but it requires using Function#bind if we want to pass arguments to those functions other than a callback.  This API would be nice:

[chain2-usage.js](flow-control-in-npm/chain2-usage.js)

```js
chain( [fn1, a, b]
     , [obj, "method", x, y, z]
     , function (cb) { doSomething(1,2,3,cb) }
     , cb
     )
```

Basically, each argument is one of:

* a function which will be called with a single cb argument
* an array containing a function and 0 or more arguments
* an array containing an object, a method name, and 0 or more arguments
* a falsey value, so we can do stuff like:
     foo && [ doFoo, foo, bar ]

Revamped to handle this calling style, chain looks like this:

[chain2.js](flow-control-in-npm/chain2.js)

```js
function chain () {
  var steps = Array.prototype.slice.call(arguments)
    , cb_ = steps.pop()
    , n = 0
    , l = steps.length
  nextStep(cb)
  function cb (er) {
    if (er) return cb_(er)
    if (++ n === l) return cb_()
    nextStep(cb)
  }
  function nextStep (cb) {
    var s = steps[n]
    // skip over falsey members
    if (!s) return cb()
    // simple function
    if (typeof s === "function") return s(cb)
    if (!Array.isArray(s)) throw new Error(
      "Invalid thing in chain: "+s)
    var obj = null
      , fn = s.shift()
    if (typeof fn === "object") {
      // [obj, "method", some, args]
      obj = fn
      fn = obj[s.shift()]
    }
    if (typeof fn !== "function") throw new Error(
      "Invalid thing in chain: "+typeof(fn))
    fn.apply(obj, s.concat(cb))
  }
}
```

## Mix and Match

Because everything in npm (and a lot of things in node) use this pattern, you can mix very high-level operations with very low-level operations.  Why, even `chain` and `asyncMap` are "action" functions, so they can take any vanilla callback, or be arguments to one another.

This is without any sophisticated "async flow control" library.  Just a few short JavaScript functions and an adherence to a few simple patterns.

As long as you stick to these patterns, you can use any Action function in any asyncMap or chain call, and make sure that all Action functions call their cb exactly once.

Get creative!  This language is powerful, and it's not that hard to do interesting things with it.
