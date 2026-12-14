---
title: Creating Custom Modules
author: Aaron Blohowiak
date: 2010-05-18T18:37:07Z
node: v0.1.102
---

Node implements [CommonJS Modules 1.0](http://commonjs.org/specs/modules/1.0/). Node's [full API doc.](http://nodejs.org/api.html#modules-285) explains their use thoroughly, but can be a bit tricky to get started.

This tutorial explains the why and how you can use Node's module system to help structure your application.

## Creating a Module

A module is just a javascript file.  Put some JS in a file and BAM! you have a module.  Good show!

[simplest-module-ever.js](creating-custom-modules/simplest-module-ever.js)

```js
answer = 42; // What is the question?
```

## Um, so why is there a tutorial?

Unfortunately, you won't be able to do anything with it just yet.

[simplest-module-ever-test.js](creating-custom-modules/simplest-module-ever-test.js)

```js
var simple = require('./simplest-module-ever');

// This will throw an error!
console.log(simple.answer);
```

There's a good reason, and it has to do with playing well with others.  One of the biggest problems in JavaScript is name collisions.  Here's an example: You get one script that makes a cool date picker and another that does a day-by-day schedule and they both define a drawCalendar() function and now it all breaks and how the heck are you going to fix it?  This happens because both names are declared in what's called the global name space.

You know how I said that a module is just a javascript file? Well, that's true, but it is evaluated in a special way.  When Node loads your javascript file it creates a new scope, so your date picker plugin can't mess with my schedule plugin.  When you are in your module, you can't see the outside world; you can just do your own thing or require other modules.  As a result, you don't have to worry about clashing with other people's stuff.

## If you can't add to the global name space, then how do you share your code?

Inside your javascript file, there is a special object. When Node creates the new context for your module, it sprinkles some objects in there like a little salt and pepper.  The [official Global Objects API](https://nodejs.org/api/globals.html) hints at the answer, but seeing is much simpler.

[simplest-module-ever-complete.js](creating-custom-modules/simplest-module-ever-complete.js)

```js
exports.answer = 42; // What is the question?
```

And now this will work the way we want.

[simplest-module-ever-complete-test.js](creating-custom-modules/simplest-module-ever-complete-test.js)

```js
var simple = require('./simplest-module-ever-complete');

// This will output 42
console.log(simple.answer);
```


## Using Parts of Modules

The basic example on the [Node.JS Home Page](http://nodejs.org) shows you how to import whole modules.

When you want to use a port of a Module you use the require function like usual, but only save a reference to a member of the returned exports object:

    var inspect = require('sys').inspect;

This creates a local variable, 'inspect' and assigns it to the 'inspect' property of the sys module.

So now you can

    inspect({Hello:"World"})

which is like `sys.inspect({Hello:"World"})` without having to type `sys.inspect` all the time.

Normal JavaScript function binding rules apply, so if you have any weirdness that you can't figure out, just import the whole module and use it like usual until you [Learn more about JavaScript Binding](http://www.reactive.io/tips/2009/04/28/binding-scope-in-javascript/)
