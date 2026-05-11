+++
title = 'Ordering Events by Time: Building a Min-Heap in Java'
date = 2026-05-11
draft = false
mermaid = true
tags = ['data-structures', 'heap', 'java', 'rtlis']
categories = ['data-structures']
slug = 'event-heap-minheap-java'
description = 'How a min-heap re-sequences out-of-order vehicle location events by timestamp, implemented from scratch in Java.'
+++

## The Problem: Event arrives out of sequence

So, I have been working on a project and it has been kinda cool, learning new stuffs, challenging and all. The project is about a real time location processing system. So, I encountered this problem, let us say some data came in for vehicles.

Data came in different order. Influenced by a lot of factors. Network among the reasons which causes increased latency and also, spatial indexing, organizing our geometric data so location based queries run fast, is irrelevant, if the data is out of chronological order. We cannot build an accurate picture of where vehicles are right now if we are processing events from the past mixed with events from the present. Chaos will surely ensue at some point.

So we need a mechanism to re sequence our data.

Upon consulting Gemini, I learnt there is a data structure for exactly this. But, I am kind of a noob to it.

Well, that is how I came to learn about heaps. Went on YT and hello interview to study it, that's where I came across  this course by AbdulBari on it (That man is the real OG). When he was explaining, he made mention that a heap is a complete binary tree.

The knowledge of my DSA class last semester on Binary Trees flooded back and it really came in handy. Although it was mostly theory based.

So what is a complete binary tree? First, a binary tree is a tree data structure where each node has at most two children. A complete binary tree is a special type of it where every level of the tree is filled but possibly with the exception of the last level which is filled from left to right.

There are actually two types of heap. We have the min heap and we have the max heap.

Let us visualize the heap as a tree. Say we have this min heap:

```
          1 (Root)
        /   \
       2     4
      / \   /
     5   8 6
```

This particular heap is a min heap because if we notice:

1. The smallest value is the root node
2. The parent of each node is less than either of its children

And for a max heap, we have this example:

```
          9 (root)
        /   \
       8     5
      / \   /
     4   6 2
```

It can be represented as an array. From the min heap tree above, we get:

```
[1, 2, 4, 5, 8, 6]
```

So how do we translate the tree into an array?

Label each node by level, from left to right: 0, 1, 2, 3, and so on. Then place each value at its labeled position in the array. Simple.

Here is the min-heap tree from above as an array:

| Index | 0 | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| Value | 1 | 2 | 4 | 5 | 8 | 6 |

When stored as a flat array, how do we know which node is whose child? Three formulas:

| Relationship | Formula |
|---|---|
| Left child of i | `2 * i + 1` |
| Right child of i | `2 * i + 2` |
| Parent of i | `(i - 1) / 2` (integer/floor division) |

These formulas are what make the heap work without pointers. No left/right child fields. No object overhead. Just an array and math.

For my project use case: events have timestamps. Earlier timestamps must be processed before later ones. This is exactly what a **min-heap** gives us, the smallest timestamp always sits at index 0, ready to be extracted next.

The two operations that keep the heap working are:

- `heapifyUp()` &rarr; bubble a value up after insertion
- `heapifyDown()` &rarr; bubble a value down after extraction



## Interactive Heap Visualizer

Play with the min-heap below. Insert values and extract the minimum. Watch how the tree rearranges itself.

{{< heap-playground >}}

## Insert: Adding an Event to the Heap

So how do we add a new event to this thing?

We put it at the end of the array. That is step one. Just append, NB, we fill from left to right as usual.

But now the heap property might be broken. The new value might be smaller than its parent. And if the parent is bigger than the child, we have violated the min-heap rule. So we fix it.

We compare the new value with its parent. If the child is smaller, we swap them. Then we compare again with the new parent. We keep doing this until either the child is not smaller than the parent, or we reach the root.

This process is called **bubble up** or **heapify up**. It is the same idea every time. Compare. Swap if needed. Move up. Repeat.

Try inserting some values using the visualizer above. Watch how they bubble up. Try inserting a value smaller than the current root, it will travel all the way to the top. That is the worst case. That is O(log n) swaps.

## ExtractMin: Getting the Next Event in Order

We have been adding events. Now we need to process them. The whole point of a min-heap is that the smallest value sits at the root. Always. So to get the next event in chronological order, we just look at index 0.

But we also need to remove it. And this removal is quite trickier than insertion.

We save the root value. That is what we return. Then we take the last element in the array, the rightmost leaf, and we move it to the root position.

Now the heap property is definitely broken. The value that was at the bottom is now at the top. It is probably bigger than one or both of its children.

So we bubble it down. We compare it with both children. If one of the children is smaller, we swap with the smaller child. Then we repeat from that child position. We keep going until the value is smaller than both its children, or it reaches a leaf with no children.

This is called **bubble down** or **heapify down**.

Try extracting the minimum a few times using the visualizer above and watch the bubble down:



## The Implementation in Java

I think we've had enough theory. Here is the actual code.

### The EventHeap Class

```java
package com.rtlis.core.temporal;

import com.rtlis.core.model.Point;

public class EventHeap {
    private Point[] heap;
    private int size;
    private int capacity;

    public EventHeap(int capacity) {
        this.capacity = capacity;
        this.heap = new Point[capacity];
        this.size = 0;
    }
}
```

This contains an array of Point objects. A size counter so we know how many elements are actually in the heap. A fixed capacity because this heap lives in memory and we do not want it growing forever. When it fills up, we flush it to disk and start a new one.

### The Point Class

Before we get into the operations, here is the Point class that EventHeap stores:

```java
package com.rtlis.core.model;

public class Point {
    private double latitude;
    private double longitude;
    private long timestamp;

    public Point(double latitude, double longitude, long timestamp) {
        this.latitude = latitude;
        this.longitude = longitude;
        this.timestamp = timestamp;
    }

    public long getTimestamp() {
        return timestamp;
    }

    public double getLatitude() {
        return latitude;
    }

    public double getLongitude() {
        return longitude;
    }

    @Override
    public String toString() {
        return "Point{lat=" + latitude + ", lon=" + longitude + ", ts=" + timestamp + "}";
    }
}
```

Each Point holds a location and a timestamp. The timestamp is what the heap compares, the latitude and longitude are the actual vehicle position we care about once events are processed in order.


### Insert

```java
public void insert(Point p) {
    if (size == capacity) throw new IllegalStateException("Heap is full");

    heap[size] = p;
    size++;
    heapifyUp(size - 1);
}
```

Put the new element at the end. Increment size. Then call heapifyUp starting from that new element index. That is it. The real work happens in heapifyUp.


### heapifyUp

```java
private void heapifyUp(int index) {
    while (index > 0) {
        int parentIndex = (index - 1) / 2;

        if (this.heap[index].getTimestamp() >= this.heap[parentIndex].getTimestamp()) {
            break;
        }

        swap(index, parentIndex);
        index = parentIndex;
    }
}
```
Line by line explanation:

* `while (index > 0)` means keep going until we reach the root. The root has index 0 and no parent.
* `int parentIndex = (index - 1) / 2` is integer/floor division that gives us the parent index automatically. Remember the formula from the table above.
* The `if` check: if the current timestamp is greater than or equal to the parent timestamp, the heap property is satisfied. We stop.
* Otherwise, we swap the two elements and move our attention to the parent old position. Then we check again from there.

### extractMin
##### (similar to pop operation in stack, remove and return)

```java
public Point extractMin() {
    if (size == 0) return null;

    Point min = heap[0];
    heap[0] = heap[size - 1];
    heap[size - 1] = null;
    size--;

    if (size > 0) heapifyDown(0);

    return min;
}
```
Line by line explanation:

* `if (size == 0) return null` &rarr; nothing to extract if the heap is empty.
* `Point min = heap[0]` &rarr; we save the root because that is the minimum value and we need to return it.
* `heap[0] = heap[size - 1]` &rarr; move the last element to the root position.
* `heap[size - 1] = null` &rarr; clear the old last slot so the garbage collector can reclaim it.
* `size--` &rarr; shrink the heap.
* `if (size > 0) heapifyDown(0)` &rarr; if the heap is not empty after removal, repair the heap starting from the root.

### heapifyDown

```java
private void heapifyDown(int index) {
    while (true) {
        int leftChild = 2 * index + 1;
        int rightChild = 2 * index + 2;
        int smallest = index;

        if (leftChild < size && heap[leftChild].getTimestamp() < heap[smallest].getTimestamp()) {
            smallest = leftChild;
        }

        if (rightChild < size && heap[rightChild].getTimestamp() < heap[smallest].getTimestamp()) {
            smallest = rightChild;
        }

        if (smallest == index) break;

        swap(index, smallest);
        index = smallest;
    }
}
```
This one is longer but the idea is the same as `heapifyUp`, just going down instead of up.

Line by line explanation:

* `int leftChild = 2 * index + 1` and `int rightChild = 2 * index + 2` &rarr; get the children indices using the formula from earlier.
* `int smallest = index` &rarr; we start by assuming the current node is the smallest.
* **Check left child**: if it exists and its timestamp is smaller, it becomes the new candidate for smallest.
* **Check right child**: same thing. If it exists and is smaller than whatever is currently smallest, it becomes the new candidate.
* `if (smallest == index) break` &rarr; if after checking both children, the current node is still the smallest, we are done. Heap property is satisfied.
* Otherwise, swap with the smaller child and continue the loop from that child position.

### The Swap Helper

```java
private void swap(int i, int j) {
    Point temp = heap[i];
    heap[i] = heap[j];
    heap[j] = temp;
}
```
Nothing fancy. Just exchanging two array positions. Pull out one value, store it temporarily, overwrite it with the other, then put the temporary value where the other one was.

### So, How does this matter to my project

So why did I build this instead of just sorting an array?

Because events arrive continuously. Vehicles keep pinging. I cannot wait until I have all the events and then sort them. That would mean no processing happens until the system stops receiving data. And a real-time system never stops receiving data.

The heap gives me two operations that are both fast:

* **Insert** is O(log n). When a new event arrives, it takes at most log n comparisons to put it in the right place.
* **ExtractMin** is O(log n). When I need the next event in chronological order, I pop the root and repair the heap in (log n) time.

If I used a sorted array, insert would be O(n) because I would have to shift elements to make space. If I used an unsorted array, extractMin would be O(n) because I would have to scan the entire array for the minimum.

The heap is the sweet spot. Both operations are logarithmic. For a stream of millions of events, I think that is what makes the difference between a system that keeps up and a system that falls behind.

And when the heap fills up? I flush all the sorted data to an SSTable on disk and start a new heap. But that is a story for another day.

Thank you for reading ❤️. Ahmad Adewumi.
